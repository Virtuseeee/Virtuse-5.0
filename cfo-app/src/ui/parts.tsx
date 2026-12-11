import { FLAGS } from '../core/flags'
import { useRef, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { BROKER_NAMES, type BrokerAccount } from '../core/brokers'
import { importCsv, UnknownFormatError } from '../core/importers'
import { ForeignCurrencyError } from '../core/importers/bank'
import type { BankAccount } from '../core/bank'
import { type AssetClass, type Liability, type ManualAsset, type Profile } from '../core/model'
import { forgetSealed, loadSealed, open, saveSealed, seal } from '../core/vault'
import { annaKrakenCsv, DEMO_PRICE_EUR } from '../data/demo'
import priceData from '../data/prices.json'
import { btcPriceEur, revalue, type PriceBook } from '../core/prices'
import { SAMPLES } from '../data/samples'
import { strings } from './strings'
import { app } from './strings-app'
import { subText } from './strings-sub'
import { start } from './strings-start'
import { openConsent, thirdPartyOk } from './consent'
import { mustPay } from '../core/subscription'
import { accountData, bankEndpoint, endSession, listBanks, newState, savePending, startAuth, startHosted, toBankAccount, type BankInfo } from '../core/bank-link'

export type Mode = 'demo' | 'own'
export const CLASS_COLOR: Record<AssetClass, string> = {
  bitcoin: '#f7931a',
  cash: '#8b949e',
  stocks: '#5faede',
  real_estate: '#a78bfa',
  pension: '#2dd4bf',
  other: '#484f58',
}
const MANUAL_CLASSES: Exclude<AssetClass, 'bitcoin'>[] = ['cash', 'stocks', 'real_estate', 'pension', 'other']

/** Price book in use. The bundled snapshot, replaced at start-up by the newer
 * prices.json served next to the app (see main.tsx). ES module live binding. */
export let BOOK = priceData as PriceBook
export function setBook(b: PriceBook): void {
  BOOK = b
}
export type PriceSrc = 'live' | 'close' | 'manual'

/** When the live Bitcoin price was read (ms), for the source lines. */
export let LIVE_AT: number | null = null
export function setLiveAt(t: number): void {
  LIVE_AT = t
}
const hhmm = (t: number, lang: Lang) => new Intl.DateTimeFormat(lang === 'sk' ? 'sk-SK' : 'en-IE', { hour: '2-digit', minute: '2-digit' }).format(new Date(t))
const btcDate = (lang: Lang) => {
  const d = BOOK.prices.instruments.find((i) => i.id === 'BTC')?.date
  return d ? F.date(d, lang) : ''
}

/** "Cena Bitcoinu 45 469 €: živá cena CoinGecko o 14:05": the price every number on the page uses. */
export function btcPriceNote(price: number, src: PriceSrc, lang: Lang): string {
  const s = start(lang)
  const e = F.eur(price, lang)
  if (src === 'live' && LIVE_AT) return s.priceLiveNote(e, hhmm(LIVE_AT, lang))
  if (src === 'manual') return s.priceManualNote(e)
  return s.priceCloseNote(e, btcDate(lang))
}

/** "7. decembra 2026 a 8. decembra 2026": the distinct dates, oldest first. */
export function joinDates(dates: (string | undefined)[], lang: Lang): string {
  const ds = [...new Set(dates.filter((d): d is string => !!d))].sort().map((d) => F.date(d, lang))
  const and = lang === 'sk' ? ' a ' : ' and '
  return ds.length <= 1 ? ds[0] ?? '' : `${ds.slice(0, -1).join(', ')}${and}${ds[ds.length - 1]}`
}

/** The close dates of the shares and funds a card shows, named as such (Bitcoin has its own note). */
export function closeNote(dates: (string | undefined)[], lang: Lang): string {
  const n = new Set(dates.filter(Boolean)).size
  if (!n) return ''
  const d = joinDates(dates, lang)
  return lang === 'sk'
    ? `Akcie a fondy: ${n > 1 ? 'posledné uzávierky' : 'posledná uzávierka'} ${d}, cenník Virtuse.`
    : `Shares and funds: ${n > 1 ? 'last closes on' : 'last close on'} ${d}, Virtuse price file.`
}

/** Where Bitcoin's daily change comes from: the live 24 hours, or the last close with its date. */
export function btcChangeNote(lang: Lang): string {
  const s = start(lang)
  const b = BOOK.prices.instruments.find((i) => i.id === 'BTC')
  return b?.liveChange && LIVE_AT ? s.chgLive(hhmm(LIVE_AT, lang)) : s.chgClose(btcDate(lang))
}

/** One line saying which Bitcoin price the app is using. */
export function priceLabel(src: PriceSrc, lang: Lang): string {
  const u = app(lang)
  const d = BOOK.prices.instruments.find((i) => i.id === 'BTC')?.date
  return src === 'live' ? u.priceLive : src === 'manual' ? u.priceManual : u.priceClose(d ? F.date(d, lang) : '')
}

export function startPrice(): number {
  return Math.round(btcPriceEur(BOOK) ?? DEMO_PRICE_EUR)
}

let idSeq = 0
const newId = () => `m${Date.now().toString(36)}${idSeq++}`


export function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kpi">
      <span className="k">{label}</span>
      <span className="v">{value}</span>
      {sub && <span className="s">{sub}</span>}
    </div>
  )
}

export function Fact({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </>
  )
}

export function PriceBox({ lang, price, setPrice, book, src }: { lang: Lang; price: number; setPrice: (n: number, src?: PriceSrc) => void; book: PriceBook; src: PriceSrc }) {
  const t = strings(lang)
  const [err, setErr] = useState(false)
  const [ask, setAsk] = useState(false)
  async function load() {
    setErr(false)
    // CoinGecko only after consent in the cookie bar: otherwise open its settings.
    if (!thirdPartyOk()) { setAsk(true); openConsent(); return }
    setAsk(false)
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur')
      const j = (await r.json()) as { bitcoin?: { eur?: number } }
      if (!j.bitcoin?.eur) throw new Error('no price')
      setLiveAt(Date.now())
      setPrice(Math.round(j.bitcoin.eur), 'live')
    } catch {
      setErr(true)
    }
  }
  return (
    <section className="pricebox">
      <label>
        <span>{t.price}</span>
        <input type="number" min={1} step={100} value={price} onChange={(e) => setPrice(Math.max(1, Number(e.target.value) || 1))} />
      </label>
      <button className="ghost" onClick={load}>{t.loadPrice}</button>
      <span className="muted small">{ask ? start(lang).consentNeeded : err ? t.priceFail : `${priceLabel(src, lang)}. ${t.priceHint}`}</span>
      <p className="muted small sources">{t.sources(F.date(book.fx.date, lang), joinDates(book.prices.instruments.map((i) => i.date), lang) || F.date(book.fx.date, lang), book.prices.instruments.length)}</p>
    </section>
  )
}

export interface ImportHandlers { onTxs: (txs: Profile['txs']) => void; onBroker: (a: BrokerAccount) => void; onBank: (a: BankAccount) => void }

/** Reads CSV texts on the device, hands the result to the handlers and returns the note to show. */
export function importTexts(texts: string[], lang: Lang, { onTxs, onBroker, onBank }: ImportHandlers): string {
  const t = strings(lang)
  {
    const msgs: string[] = []
    for (const text of texts) {
      try {
        const r = importCsv(text)
        if (r.kind === 'btc') {
          onTxs(r.txs)
          msgs.push(t.imported(r.txs.length, r.skipped))
        } else if (r.kind === 'bank') {
          onBank(r.account)
          msgs.push(t.importedBank(r.account.txs.length, r.account.balanceEur !== undefined))
        } else {
          onBroker(r.account)
          msgs.push(t.importedBroker(BROKER_NAMES[r.account.source], r.account.has.positions ? r.account.holdings.length : -1))
        }
      } catch (e) {
        msgs.push(e instanceof UnknownFormatError ? t.unknownFormat : e instanceof ForeignCurrencyError ? t.bankCurrency(e.currency) : t.readError)
      }
    }
    return msgs.join(' ')
  }
}

export function ImportBox({ lang, onTxs, onBroker, onBank, onNote }: ImportHandlers & { lang: Lang; onNote: (m: string) => void }) {
  const t = strings(lang)
  const input = useRef<HTMLInputElement>(null)
  const handle = (texts: string[]) => onNote(importTexts(texts, lang, { onTxs, onBroker, onBank }))
  const samples: [string, string[]][] = [
    ['Kraken', [annaKrakenCsv()]],
    ['XTB', [SAMPLES.xtbPositions, SAMPLES.xtbCash]],
    [lang === 'sk' ? 'Interactive Brokers' : 'IBKR', [SAMPLES.ibkr]],
    ['Trading 212', [SAMPLES.t212]],
    [t.bankSample, [SAMPLES.bank]],
  ]
  return (
    <section className="card" id="import" tabIndex={-1}>
      <h2>{t.import}</h2>
      <p className="muted">{t.importLead}</p>
      <ul className="howto">
        {t.howto.map(([who, how]) => <li key={who}><b>{who}</b> {how}</li>)}
      </ul>
      <div className="row">
        <button onClick={() => input.current?.click()}>{t.chooseFile}</button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          multiple
          hidden
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])]
            if (files.length) handle(await Promise.all(files.map((f) => f.text())))
            e.target.value = ''
          }}
        />
      </div>
      <div className="row">
        <span className="muted small">{t.sampleFile}:</span>
        {samples.map(([name, texts]) => (
          <button key={name} className="ghost" onClick={() => handle(texts)}>{name}</button>
        ))}
      </div>
    </section>
  )
}

export function BrokersCard({ lang, accounts, book }: { lang: Lang; accounts: BrokerAccount[]; book: PriceBook }) {
  const t = strings(lang)
  return (
    <section className="card">
      <h2>{t.brokers}</h2>
      <div className="brokers">
        {accounts.map((raw) => {
          const { account: a, holdings, unpriced } = revalue(raw, book)
          const notes = a.notes.filter((n) => !(n === 'valued_at_cost' && unpriced === 0 && holdings.length > 0))
          return (
            <div key={a.source} className="broker">
              <h3>{BROKER_NAMES[a.source]}{a.period && <span className="muted small"> · {a.period}</span>}</h3>
              <dl className="facts">
                {a.has.positions && <Fact k={a.valuedAt === 'cost' ? t.investedAtCost : t.investedMarket} v={F.eur(a.investedValueEur, lang)} />}
                {a.has.cash && <Fact k={t.cash} v={F.eur(a.cashEur, lang)} />}
                {a.has.cash && <Fact k={t.deposited} v={F.eur(a.depositedEur - a.withdrawnEur, lang)} />}
                {a.has.cash && <Fact k={t.income} v={F.eur(a.dividendsEur, lang, 2)} />}
                {a.has.cash && a.taxWithheldEur > 0 && <Fact k={t.taxWithheld} v={F.eur(a.taxWithheldEur, lang, 2)} />}
                {a.has.cash && <Fact k={t.brokerFees} v={F.eur(a.feesEur, lang, 2)} />}
              </dl>
              {holdings.length > 0 && (
                <ul className="items holdings">
                  {holdings.map((h) => (
                    <li key={h.symbol}>
                      <span>{h.symbol}<small className={`basis b-${h.basis}`}>{t.basis[h.basis]}</small></span>
                      <em>{F.qty(h.quantity, lang)} {t.pcs}</em>
                      <b title={h.currency !== 'EUR' && h.value !== undefined ? F.money(h.value, h.currency, lang) : undefined}>{h.basis === 'none' ? '–' : F.eur(h.valueEur, lang)}</b>
                    </li>
                  ))}
                </ul>
              )}
              {unpriced > 0 && <p className="muted small">{t.unpricedNote(unpriced)}</p>}
              {!a.has.positions && <p className="muted small">{t.missingPositions}</p>}
              {!a.has.cash && <p className="muted small">{t.missingCash}</p>}
              {notes.map((n) => <p key={n} className="muted small">{t.note(n)}</p>)}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function ManualBox({ lang, profile, setProfile }: { lang: Lang; profile: Profile; setProfile: (fn: (p: Profile) => Profile) => void }) {
  const t = strings(lang)
  const [name, setName] = useState('')
  const [cls, setCls] = useState<ManualAsset['assetClass']>('cash')
  const [amt, setAmt] = useState('')
  const [dName, setDName] = useState('')
  const [dKind, setDKind] = useState<Liability['kind']>('mortgage')
  const [dAmt, setDAmt] = useState('')
  const [err, setErr] = useState('')
  const s = start(lang)

  return (
    <section className="card">
      <h2>{t.manual}</h2>
      <p className="muted">{t.manualLead}</p>
      <ul className="items">
        {profile.manualAssets.map((a) => (
          <li key={a.id}>
            <span>{a.name}</span><em>{t.classes[a.assetClass]}</em><b>{F.eurExact(a.valueEur, lang)}</b>
            <button className="link" onClick={() => setProfile((p) => ({ ...p, manualAssets: p.manualAssets.filter((x) => x.id !== a.id) }))}>{t.remove}</button>
          </li>
        ))}
        {profile.liabilities.map((l) => (
          <li key={l.id} className="debt">
            <span>{l.name}</span><em>{t.debtKinds[l.kind]}</em><b>−{F.eurExact(l.balanceEur, lang)}</b>
            <button className="link" onClick={() => setProfile((p) => ({ ...p, liabilities: p.liabilities.filter((x) => x.id !== l.id) }))}>{t.remove}</button>
          </li>
        ))}
      </ul>
      <form className="row mform" noValidate onSubmit={(e) => {
        e.preventDefault()
        const v = F.parseAmount(amt)
        if (!name.trim() || !(v !== undefined && v > 0)) return setErr('a')
        setErr('')
        setProfile((p) => ({ ...p, manualAssets: [...p.manualAssets, { id: newId(), name: name.trim(), assetClass: cls, valueEur: Math.round(v * 100) / 100 }] }))
        setName(''); setAmt('')
      }}>
        <label className="fld"><span>{s.name}</span><input id="ma-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="fld"><span>{s.kind}</span><select value={cls} onChange={(e) => setCls(e.target.value as ManualAsset['assetClass'])}>
          {MANUAL_CLASSES.map((c) => <option key={c} value={c}>{t.classes[c]}</option>)}
        </select></label>
        <label className="fld"><span>{s.amountEur}</span><input type="text" inputMode="decimal" autoComplete="off" value={amt} onChange={(e) => setAmt(e.target.value)} aria-invalid={err === 'a'} /></label>
        <button type="submit">{t.add}</button>
      </form>
      {err === 'a' && <p className="note small" role="alert">{s.amountBad}</p>}
      <form className="row mform" noValidate onSubmit={(e) => {
        e.preventDefault()
        const v = F.parseAmount(dAmt)
        if (!dName.trim() || !(v !== undefined && v > 0)) return setErr('d')
        setErr('')
        setProfile((p) => ({ ...p, liabilities: [...p.liabilities, { id: newId(), name: dName.trim(), kind: dKind, balanceEur: Math.round(v * 100) / 100 }] }))
        setDName(''); setDAmt('')
      }}>
        <label className="fld"><span>{s.name}</span><input value={dName} onChange={(e) => setDName(e.target.value)} /></label>
        <label className="fld"><span>{s.kind}</span><select value={dKind} onChange={(e) => setDKind(e.target.value as Liability['kind'])}>
          {(Object.keys(t.debtKinds) as Liability['kind'][]).map((k) => <option key={k} value={k}>{t.debtKinds[k]}</option>)}
        </select></label>
        <label className="fld"><span>{s.amountEur}</span><input type="text" inputMode="decimal" autoComplete="off" value={dAmt} onChange={(e) => setDAmt(e.target.value)} aria-invalid={err === 'd'} /></label>
        <button type="submit" className="ghost">{t.addDebt}</button>
      </form>
      {err === 'd' && <p className="note small" role="alert">{s.amountBad}</p>}
      <label className="row inline">
        <span className="muted">{t.extraBtc}</span>
        <input type="number" min={0} step={0.001} value={profile.extraBtc || ''} placeholder="0" onChange={(e) => setProfile((p) => ({ ...p, extraBtc: Math.max(0, Number(e.target.value) || 0) }))} />
      </label>
    </section>
  )
}

export function VaultBox({ lang, profile, onOpen, onSaved }: { lang: Lang; profile: Profile; onOpen: (p: Profile) => void; onSaved?: () => void }) {
  const t = strings(lang)
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')
  return (
    <section className="card">
      <h2>{t.vault}</h2>
      <p className="muted">{t.vaultLead}</p>
      <div className="row">
        <input type="password" autoComplete="new-password" placeholder={t.passphrase} value={pass} onChange={(e) => setPass(e.target.value)} aria-label={t.passphrase} />
        <button onClick={async () => {
          try { saveSealed(await seal(profile, pass)); setMsg(t.saved); onSaved?.() } catch { setMsg(t.shortPass) }
        }}>{t.save}</button>
        <button className="ghost" onClick={async () => {
          const s = loadSealed()
          if (!s) return setMsg(t.nothingSaved)
          try { onOpen(await open(s, pass)); setMsg(t.opened) } catch { setMsg(t.wrongPass) }
        }}>{t.openVault}</button>
        <button className="link" onClick={() => { forgetSealed(); setMsg(t.forgotten) }}>{t.forget}</button>
      </div>
      {msg && <p className="note" role="status">{msg}</p>}
    </section>
  )
}

/* ------------------------------------------------------------ Bank connection */

const BANK_COUNTRIES = ['SK', 'CZ', 'AT', 'DE', 'FI']

export function BankConnectBox({ lang, accounts, onUpdate, onRemove, go }: { lang: Lang; accounts: BankAccount[]; onUpdate: (acc: BankAccount) => void; onRemove: (sessionId: string) => void; go: (p: 'data', section?: string) => void }) {
  const a = app(lang)
  // A paid call: without an active subscription on this device nothing is sent.
  const [needPay, setNeedPay] = useState(false)
  const unpaid = () => {
    if (!mustPay(location.hostname)) return false
    setMsg(''); setNeedPay(true)
    return true
  }
  const base = bankEndpoint(location.hostname)
  const [country, setCountry] = useState('SK')
  const [banks, setBanks] = useState<BankInfo[] | null>(null)
  const [find, setFind] = useState('')
  const [psu, setPsu] = useState<'personal' | 'business'>('personal')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const linked = accounts.filter((x) => x.link)
  const fail = (r: { reason: string }) => setMsg(r.reason === 'off' ? a.bankOff : r.reason === 'limit' ? a.bankLimit : r.reason === 'pay' ? subText(lang).bankPay : r.reason === 'expired' ? a.bankExpired : a.bankFail)

  async function load() {
    if (!base || unpaid()) return
    setBusy(true); setMsg(''); setBanks(null)
    const r = await listBanks(base, country)
    if (r.ok && r.value.hosted) return hosted()
    setBusy(false)
    if (r.ok) setBanks(r.value.banks)
    else fail(r)
  }
  // Igdrasil shows its own bank picker; we only keep the connection id for the return.
  async function hosted() {
    setBusy(true); setMsg(`${a.bankHosted} ${a.bankLeaving}`)
    const r = await startHosted(base!, lang)
    if (!r.ok) { setBusy(false); return fail(r) }
    savePending({ state: r.value.connection_id.toLowerCase(), bank: '', country: '', at: Date.now() })
    location.assign(r.value.url)
  }
  async function connect(bank: BankInfo) {
    if (!base || unpaid()) return
    const type = bank.psu_types.includes(psu) ? psu : bank.psu_types[0] ?? 'personal'
    const state = newState()
    setBusy(true); setMsg(a.bankLeaving)
    const r = await startAuth(base, bank, type, state, lang)
    if (!r.ok) { setBusy(false); return fail(r) }
    savePending({ state, bank: bank.name, country: bank.country, at: Date.now() })
    location.assign(r.value.url)
  }
  async function refresh(acc: BankAccount) {
    if (!base || !acc.link || unpaid()) return
    setBusy(true); setMsg('')
    const r = await accountData(base, acc.link.sessionId, acc.link.accountUid, undefined)
    setBusy(false)
    if (!r.ok) return fail(r)
    const session = { session_id: acc.link.sessionId, valid_until: acc.link.validUntil, aspsp: { name: acc.link.bank, country: acc.link.country }, accounts: [] }
    const next = toBankAccount(session, { uid: acc.link.accountUid, key: acc.id.replace(/^(eb|ig):/, ''), name: acc.name.split(' · ').slice(1).join(' · '), iban_tail: null, currency: 'EUR' }, r.value, acc)
    onUpdate(next)
    setMsg(a.bankRefreshDone)
  }
  async function disconnect(sessionId: string) {
    // Igdrasil keeps fetched data: removing the last connected bank erases it there too.
    const ig = linked.some((x) => x.link!.sessionId === sessionId && x.link!.provider === 'igdrasil')
    const last = ig && !linked.some((x) => x.link!.provider === 'igdrasil' && x.link!.sessionId !== sessionId)
    const r = base ? await endSession(base, sessionId, fetch, last) : null
    onRemove(sessionId)
    // Erase asked but Igdrasil did not confirm it: say so instead of a plain "done".
    setMsg(last && r && (!r.ok || r.value.ok === false) ? a.bankEraseFail : a.bankDisconnected)
  }

  const shown = (banks ?? []).filter((b) => b.name.toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <section className="card" id="bank-connect" tabIndex={-1}>
      <h2>{a.bankTitle}</h2>
      <p className="muted">{a.bankLead}</p>
      {base && FLAGS.bankTest && <p className="muted small">{a.bankSandbox}</p>}
      {!base ? (
        <p className="note">{a.bankOnlyStaging}</p>
      ) : (
        <>
          <div className="row">
            <select value={country} onChange={(e) => { setCountry(e.target.value); setBanks(null) }} aria-label={a.bankCountry}>
              {BANK_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div className="seg" role="group">
              <button className={psu === 'personal' ? 'on' : ''} onClick={() => setPsu('personal')}>{a.bankPersonal}</button>
              <button className={psu === 'business' ? 'on' : ''} onClick={() => setPsu('business')}>{a.bankBusiness}</button>
            </div>
            <button onClick={load} disabled={busy}>{a.bankShow}</button>
          </div>
          {banks && (
            <>
              <input type="search" placeholder={a.bankFind} value={find} onChange={(e) => setFind(e.target.value)} aria-label={a.bankFind} />
              {shown.length === 0 ? <p className="muted">{a.bankEmpty}</p> : (
                <ul className="bank-list">
                  {shown.slice(0, 40).map((b) => (
                    <li key={`${b.country}-${b.name}`}>
                      <button className="ghost" disabled={busy} onClick={() => connect(b)}>{a.bankGo(b.name)}</button>
                      {b.beta && <span className="tag">beta</span>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
      {linked.length > 0 && (
        <>
          <h3>{a.bankLinked}</h3>
          <ul className="bank-list">
            {linked.map((x) => (
              <li key={x.id}>
                <b>{x.name}</b>
                {x.balanceEur !== undefined && <span> {F.eur(x.balanceEur, lang, 2)}</span>}
                <span className="muted small"> · {a.bankRefreshed(F.date(x.link!.refreshedAt, lang))}{x.link!.validUntil ? ` · ${a.bankValid(F.date(x.link!.validUntil, lang))}` : ''}</span>
                <span className="row">
                  <button className="ghost" disabled={busy || !base} onClick={() => refresh(x)}>{a.bankRefresh}</button>
                  <button className="link" disabled={busy} onClick={() => disconnect(x.link!.sessionId)}>{a.bankDisconnect}</button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {needPay && <p className="note pay-note" role="status">{start(lang).payBank} <button className="link" onClick={() => go('data', 'subscription')}>{start(lang).payCta}</button></p>}
      {msg && <p className="note" role="status">{msg}</p>}
    </section>
  )
}
