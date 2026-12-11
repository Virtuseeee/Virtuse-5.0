// "Add New Asset / Add Liability": the type picker (same groups as CFO Silvia),
// then a short form per type. Everything is typed by hand and stays in the profile.

import { useEffect, useMemo, useRef, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import type { DebtType, Liability, ManualAsset, ManualType, Profile } from '../core/model'
import { classFor, DEBT_TYPES, debtType, kindFor, MANUAL_TYPES, manualInstrument, manualType } from '../core/manual'
import { MAIN, portfolioOf, type Scope } from '../core/portfolios'
import { BOOK } from './parts'
import { PortfolioDialog, PortfolioSelect } from './portfolios'
import { ux, type Opt } from './strings-ux'
import type { Page } from './strings-app'

export type Side = 'asset' | 'liability'
export interface AddTarget {
  side: Side
  /** Open straight on this type's form (or the bank choice for 'bank'). */
  type?: ManualType | DebtType
  editId?: string
}

const I: Record<string, string> = {
  bank: 'M3 10h18M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20h18M12 3l9 5H3z',
  real_estate: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  vehicle: 'M5 16h14M3 18v-5l2-6h14l2 6v5zM7 18v2M17 18v2M7 13h.01M17 13h.01',
  bitcoin: 'M9 4v16M13 4v2M13 18v2M7 6h7a3 3 0 0 1 0 6H7m0 0h8a3 3 0 0 1 0 6H7',
  public: 'M3 20h18M4 16l5-6 4 3 7-8',
  private: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18',
  metals: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8',
  collectibles: 'M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M9 3h6l1 4M9 21h6l1-4M12 10v2l1 1',
  business: 'M3 7h18v12H3zM8 7V4h8v3M3 12h18M11 12v2h2v-2',
  other: 'M12 3v14M12 4l7 11h-7M4 18h16l-2 3H6z',
  credit_card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  mortgage_loan: 'M3 20h18M4 6l5 6 4-3 7 8',
  debt_other: 'M3 14h4l4 2h5a2 2 0 0 0 0-4h-4M3 20h4l9-1 5-4M15 6m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
}
const SAFE = ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M15 7a4 4 0 1 1-3.9 5H8v3H5v3H2v-3l7.1-7.1A4 4 0 0 1 15 7zM16 8h.01', 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', 'M9 4H5v16h4M14 8l4 4-4 4M9 12h9']
export const typeIcon = (side: Side, t: string) => I[side === 'liability' && t === 'other' ? 'debt_other' : t]

export function Icon({ d }: { d: string }) {
  return <svg className="ty-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
}

/** The grid of types. Used inline on the Portfolio page and inside the dialog. */
export function TypePicker({ lang, side, setSide, onPick }: { lang: Lang; side: Side; setSide: (s: Side) => void; onPick: (t: ManualType | DebtType) => void }) {
  const u = ux(lang)
  const list = side === 'asset' ? MANUAL_TYPES : DEBT_TYPES
  const label = (t: string): [string, string] => (side === 'asset' ? u.types[t as ManualType] : u.debtTypes[t as DebtType])
  return (
    <div className="picker">
      <div className="seg side-seg" role="radiogroup">
        <button type="button" role="radio" aria-checked={side === 'asset'} className={side === 'asset' ? 'on' : ''} onClick={() => setSide('asset')}>{u.addNewAsset}</button>
        <button type="button" role="radio" aria-checked={side === 'liability'} className={side === 'liability' ? 'on' : ''} onClick={() => setSide('liability')}>{u.addLiability}</button>
      </div>
      <p className="muted small">{side === 'asset' ? u.pickAsset : u.pickLiability}</p>
      <div className="ty-grid">
        {list.map((t, i) => {
          const [h, p] = label(t)
          return (
            <button type="button" key={t} className={`ty-card ${side === 'asset' && i === 0 ? 'wide' : ''}`} onClick={() => onPick(t)}>
              <span><b>{h}</b><span>{p}</span></span>
              <Icon d={typeIcon(side, t)} />
            </button>
          )
        })}
      </div>
      <p className="muted small lock">{u.securityNote}</p>
    </div>
  )
}

/* ------------------------------------------------------------- fields */

type Kind = 'text' | 'num' | 'select' | 'date' | 'toggle'
interface Field { key: string; label: string; kind: Kind; opts?: Opt[]; req?: boolean; ph?: string; hint?: string; def?: string; half?: boolean }

// Keys stored on the item itself; everything else goes to `detail`.
const ASSET_CORE = ['name', 'value', 'btc', 'symbol', 'quantity', 'ownershipPct', 'costEur', 'boughtOn']
const DEBT_CORE = ['name', 'balance', 'ratePct', 'monthlyEur']

function assetFields(type: ManualType, lang: Lang, profile: Profile): Field[] {
  const u = ux(lang)
  const f = u.f
  const opt = (b: boolean) => (b ? '' : ` ${u.optional}`)
  const name = (ph: string): Field => ({ key: 'name', label: f.name, kind: 'text', req: true, ph })
  const cost: Field = { key: 'costEur', label: f.cost + opt(false), kind: 'num', half: true }
  const bought: Field = { key: 'boughtOn', label: f.bought + opt(false), kind: 'date', half: true }
  const value = (label = f.value): Field => ({ key: 'value', label, kind: 'num', req: true, ph: '0' })
  const mortgages: Opt[] = [['', f.none], ...profile.liabilities.filter((l) => debtType(l) === 'mortgage_loan').map((l) => [l.id, l.name] as Opt)]
  switch (type) {
    case 'bank':
      return [name(lang === 'sk' ? 'napríklad Bežný účet Tatra banka' : 'e.g. Current account'), { key: 'institution', label: f.institution + opt(false), kind: 'text', half: true }, { key: 'accountType', label: f.accountType, kind: 'select', opts: u.opts.accountType, half: true }, value(f.balance)]
    case 'real_estate':
      return [name(lang === 'sk' ? 'napríklad Byt v Bratislave' : 'e.g. Flat in Bratislava'), { key: 'propertyType', label: f.propertyType, kind: 'select', opts: u.opts.propertyType, half: true }, { key: 'ownershipPct', label: f.ownership, kind: 'num', hint: f.ownershipHint, def: '100', half: true }, { key: 'primary', label: f.primary, kind: 'toggle', hint: f.primaryHint }, cost, bought, { key: 'city', label: f.city + opt(false), kind: 'text' }, value(), ...(mortgages.length > 1 ? [{ key: 'mortgageId', label: f.mortgage, kind: 'select' as Kind, opts: mortgages }] : [])]
    case 'vehicle':
      return [name(lang === 'sk' ? 'napríklad Škoda Octavia' : 'e.g. Family car'), { key: 'vehicleType', label: f.vehicleType, kind: 'select', opts: u.opts.vehicleType, half: true }, { key: 'year', label: f.year + opt(false), kind: 'num', half: true }, cost, bought, value()]
    case 'bitcoin':
      return [name(lang === 'sk' ? 'napríklad Trezor, Coldcard, Kraken' : 'e.g. Trezor, Coldcard, Kraken'), { key: 'custody', label: f.custody, kind: 'select', opts: u.opts.custody }, { key: 'btc', label: f.btc, kind: 'num', req: true, ph: '0.0000' }, cost, bought]
    case 'public':
      return [name(lang === 'sk' ? 'napríklad ETF u brokera' : 'e.g. ETF at my broker'), { key: 'symbol', label: f.symbol + opt(false), kind: 'text', ph: 'VWCE, IE00BK5BQT80', half: true }, { key: 'quantity', label: f.quantity + opt(false), kind: 'num', half: true }, cost, bought, value(f.valueNow)]
    case 'private':
      return [name(lang === 'sk' ? 'napríklad Podiel v startupe' : 'e.g. Stake in a start-up'), { key: 'privType', label: f.privType, kind: 'select', opts: u.opts.privType, half: true }, { key: 'ownershipPct', label: f.ownership + opt(false), kind: 'num', hint: f.ownershipHint, half: true }, { key: 'costEur', label: f.invested + opt(false), kind: 'num', half: true }, bought, value(f.valueNow)]
    case 'metals':
      return [name(lang === 'sk' ? 'napríklad Zlaté mince' : 'e.g. Gold coins'), { key: 'metal', label: f.metal, kind: 'select', opts: u.opts.metal, half: true }, { key: 'form', label: f.form, kind: 'select', opts: u.opts.form, half: true }, { key: 'weight', label: f.weight + opt(false), kind: 'num', half: true }, { ...cost, half: true }, value()]
    case 'collectibles':
      return [name(lang === 'sk' ? 'napríklad Hodinky' : 'e.g. Watch'), { key: 'collType', label: f.collType, kind: 'select', opts: u.opts.collType }, cost, bought, value()]
    case 'business':
      return [name(lang === 'sk' ? 'napríklad Moja s.r.o.' : 'e.g. My company Ltd'), { key: 'ownershipPct', label: f.ownership, kind: 'num', req: true, def: '100', hint: f.ownershipHint }, value(f.companyValue)]
    case 'other':
      return [name(lang === 'sk' ? 'napríklad tretí pilier' : 'e.g. Pension fund'), { key: 'otherType', label: f.otherType, kind: 'select', opts: u.opts.otherType }, value(f.valueNow), { key: 'note', label: f.note + opt(false), kind: 'text' }]
  }
}

function debtFields(type: DebtType, lang: Lang, profile: Profile): Field[] {
  const u = ux(lang)
  const f = u.f
  const o = ` ${u.optional}`
  const name = (ph: string): Field => ({ key: 'name', label: f.name, kind: 'text', req: true, ph })
  const balance: Field = { key: 'balance', label: f.debtBalance, kind: 'num', req: true, ph: '0' }
  const props: Opt[] = [['', f.none], ...profile.manualAssets.filter((a) => manualType(a) === 'real_estate').map((a) => [a.id, a.name] as Opt)]
  switch (type) {
    case 'credit_card':
      return [name(lang === 'sk' ? 'napríklad Kreditná karta VÚB' : 'e.g. Visa card'), { key: 'issuer', label: f.issuer + o, kind: 'text', half: true }, { key: 'limit', label: f.limit + o, kind: 'num', half: true }, balance, { key: 'ratePct', label: f.rate + o, kind: 'num' }]
    case 'mortgage_loan':
      return [name(lang === 'sk' ? 'napríklad Hypotéka na byt' : 'e.g. Mortgage'), { key: 'loanKind', label: f.loanKind, kind: 'select', opts: u.opts.loanKind }, balance, { key: 'ratePct', label: f.rate + o, kind: 'num', half: true }, { key: 'monthlyEur', label: f.monthly + o, kind: 'num', half: true }, { key: 'endDate', label: f.endDate + o, kind: 'date', half: true }, ...(props.length > 1 ? [{ key: 'propertyId', label: f.property, kind: 'select' as Kind, opts: props, half: true }] : [])]
    case 'other':
      return [name(lang === 'sk' ? 'napríklad Doplatok dane' : 'e.g. Tax to pay'), { key: 'otherDebt', label: f.otherDebt, kind: 'select', opts: u.opts.otherDebt }, balance, { key: 'due', label: f.due + o, kind: 'date' }]
  }
}

const num = (v: string | undefined): number | undefined => {
  if (v === undefined || v.trim() === '') return undefined
  const n = Number(v.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}
const str = (n: number | undefined) => (n === undefined ? '' : String(n))

function assetToValues(a: ManualAsset): Record<string, string> {
  const legacy: Record<string, string> = a.type ? {} : { otherType: a.assetClass === 'pension' ? 'pension' : 'other', accountType: a.assetClass === 'stocks' ? 'brokerage' : 'current' }
  return { ...legacy, ...(a.detail ?? {}), name: a.name, value: a.valueEur ? String(a.valueEur) : '', btc: str(a.btc), symbol: a.symbol ?? '', quantity: str(a.quantity), ownershipPct: str(a.ownershipPct), costEur: str(a.costEur), boughtOn: a.boughtOn ?? '' }
}
function debtToValues(l: Liability): Record<string, string> {
  const loanKind = l.detail?.loanKind ?? (l.kind === 'mortgage' ? 'mortgage' : l.kind === 'btc_loan' ? 'btc_loan' : 'loan')
  return { ...(l.detail ?? {}), loanKind, name: l.name, balance: String(l.balanceEur), ratePct: str(l.ratePct), monthlyEur: str(l.monthlyEur) }
}

let seq = 0
const newId = (p: string) => `${p}${Date.now().toString(36)}${seq++}`

function buildAsset(type: ManualType, v: Record<string, string>, fields: Field[], id: string, pf: string): ManualAsset {
  const detail: Record<string, string> = {}
  for (const fl of fields) if (!ASSET_CORE.includes(fl.key) && v[fl.key]) detail[fl.key] = v[fl.key]
  return {
    id,
    name: v.name.trim(),
    type,
    assetClass: classFor(type, detail),
    valueEur: num(v.value) ?? 0,
    btc: num(v.btc),
    symbol: v.symbol?.trim() || undefined,
    quantity: num(v.quantity),
    ownershipPct: num(v.ownershipPct),
    costEur: num(v.costEur),
    boughtOn: v.boughtOn || undefined,
    detail,
    portfolioId: pf === MAIN ? undefined : pf,
  }
}

function buildDebt(type: DebtType, v: Record<string, string>, fields: Field[], id: string, pf: string): Liability {
  const detail: Record<string, string> = {}
  for (const fl of fields) if (!DEBT_CORE.includes(fl.key) && v[fl.key]) detail[fl.key] = v[fl.key]
  return { id, name: v.name.trim(), type, kind: kindFor(type, v.loanKind), balanceEur: num(v.balance) ?? 0, ratePct: num(v.ratePct), monthlyEur: num(v.monthlyEur), detail, portfolioId: pf === MAIN ? undefined : pf }
}

/* ------------------------------------------------------------- dialog */

export function AddDialog({ lang, profile, setProfile, target, onClose, go, demo, scope }: { lang: Lang; profile: Profile; setProfile: (fn: (p: Profile) => Profile) => void; target: AddTarget; onClose: (note?: string) => void; go: (p: Page, section?: string) => void; demo: boolean; scope: Scope }) {
  const u = ux(lang)
  const editAsset = target.editId ? profile.manualAssets.find((a) => a.id === target.editId) : undefined
  const editDebt = target.editId ? profile.liabilities.find((l) => l.id === target.editId) : undefined
  const startType = editAsset ? manualType(editAsset) : editDebt ? debtType(editDebt) : target.type
  const [side, setSide] = useState<Side>(editDebt ? 'liability' : target.side)
  const [type, setType] = useState<ManualType | DebtType | undefined>(startType)
  const [bankStep, setBankStep] = useState(!target.editId && target.side === 'asset' && startType === 'bank')
  const [values, setValues] = useState<Record<string, string>>(() => (editAsset ? assetToValues(editAsset) : editDebt ? debtToValues(editDebt) : {}))
  const [err, setErr] = useState('')
  const [pf, setPf] = useState<string>(() => (editAsset ? portfolioOf(editAsset, profile) : editDebt ? portfolioOf(editDebt, profile) : scope === 'all' ? MAIN : scope))
  const [newPf, setNewPf] = useState(false)
  // After "Manual" on the Add account step the bank type opens its form, not that step again.
  const [byHand, setByHand] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('input, select, button.ty-card, .bank-pick button')?.focus()
  }, [type, side, bankStep])

  const fields = useMemo(() => (type ? (side === 'asset' ? assetFields(type as ManualType, lang, profile) : debtFields(type as DebtType, lang, profile)) : []), [type, side, lang, profile])
  useEffect(() => {
    setValues((v) => {
      const next = { ...v }
      for (const fl of fields) if (next[fl.key] === undefined) next[fl.key] = fl.def ?? (fl.kind === 'select' && fl.opts ? fl.opts[0][0] : '')
      return next
    })
  }, [fields])

  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }))
  const typeLabel = type ? (side === 'asset' ? u.types[type as ManualType][0] : u.debtTypes[type as DebtType][0]) : ''
  const pick = (t: ManualType | DebtType) => {
    setValues({})
    setErr('')
    setType(t)
    setBankStep(side === 'asset' && t === 'bank' && !byHand)
  }
  const back = () => { setType(undefined); setBankStep(false); setErr('') }

  // A listed holding the price file knows needs no typed value.
  const priced = type === 'public' && side === 'asset' ? manualInstrument({ id: '', name: '', assetClass: 'stocks', valueEur: 0, symbol: values.symbol }, BOOK) : null

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!type) return
    const missing = fields.some((fl) => fl.req && !(values[fl.key] ?? '').trim() && !(fl.key === 'value' && priced && num(values.quantity)))
    const bad = fields.some((fl) => fl.kind === 'num' && (values[fl.key] ?? '') !== '' && (num(values[fl.key]) === undefined || num(values[fl.key])! < 0))
    if (missing || bad) return setErr(u.required)
    if (side === 'asset') {
      const item = buildAsset(type as ManualType, values, fields, editAsset?.id ?? newId('m'), pf)
      setProfile((p) => ({ ...p, manualAssets: editAsset ? p.manualAssets.map((a) => (a.id === item.id ? item : a)) : [...p.manualAssets, item] }))
      onClose(u.added(item.name))
    } else {
      const item = buildDebt(type as DebtType, values, fields, editDebt?.id ?? newId('l'), pf)
      setProfile((p) => ({ ...p, liabilities: editDebt ? p.liabilities.map((l) => (l.id === item.id ? item : l)) : [...p.liabilities, item] }))
      onClose(u.added(item.name))
    }
  }
  const remove = () => {
    if (editAsset) setProfile((p) => ({ ...p, manualAssets: p.manualAssets.filter((a) => a.id !== editAsset.id) }))
    if (editDebt) setProfile((p) => ({ ...p, liabilities: p.liabilities.filter((l) => l.id !== editDebt.id) }))
    onClose()
  }

  const title = !type ? (side === 'asset' ? u.addAsset : u.addLiability) : bankStep ? u.acct.title : `${target.editId ? u.edit : u.add}: ${typeLabel}`

  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon x" onClick={() => onClose()} aria-label={u.cancel}>×</button>
        </div>
        {demo && <p className="muted small">{u.demoNote}</p>}
        {bankStep && <p className="muted">{u.acct.lead}</p>}
        <PortfolioSelect lang={lang} profile={profile} value={pf} onChange={setPf} onNew={() => setNewPf(true)} label={u.pf.addTo} />
        {!type && <TypePicker lang={lang} side={side} setSide={(s) => { setSide(s); setType(undefined) }} onPick={pick} />}
        {type && bankStep && (
          <div className="bank-pick">
            <ul className="safe">
              {u.acct.safe.map((x, i) => <li key={x}><Icon d={SAFE[i]} />{x}</li>)}
            </ul>
            <button type="button" className="link" onClick={() => { onClose(); go('data', 'leaves') }}>{u.acct.more}</button>
            <div className="src-grid">
              {u.acct.sources.map(([k, h, p]) => (
                <button key={k} type="button" className="src-card" onClick={() => { onClose(); go('data', k === 'bank' ? 'bank-connect' : 'import') }}>
                  <span className={`src-logo s-${k}`} aria-hidden="true">{k === 'bank' ? <Icon d={I.bank} /> : k === 'csv' ? <Icon d="M12 16V4M7 9l5-5 5 5M4 20h16" /> : h.replace(/[^A-Z0-9]/g, '').slice(0, 2) || h.slice(0, 2)}</span>
                  <b>{h}</b>
                  <small>{p}</small>
                </button>
              ))}
            </div>
            <p className="or"><span>{u.acct.or}</span></p>
            <button type="button" className="src-card manual" onClick={() => { setByHand(true); setType(undefined); setBankStep(false) }}>
              <b>{u.acct.manual}</b>
              <small>{u.acct.manualLead}</small>
            </button>
            <p className="muted small">{u.acct.note}</p>
          </div>
        )}
        {type && !bankStep && (
          <form className="aform" onSubmit={submit} noValidate>
            {fields.map((fl) => (
              <label key={fl.key} className={`fld ${fl.half ? 'half' : ''} ${fl.kind === 'toggle' ? 'tog' : ''}`}>
                <span className="fl">{fl.label}{fl.req && <i aria-hidden="true"> *</i>}{fl.hint && fl.kind !== 'toggle' && <small> ({fl.hint})</small>}</span>
                {fl.kind === 'select' ? (
                  <select value={values[fl.key] ?? ''} onChange={(e) => set(fl.key, e.target.value)}>
                    {fl.opts!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ) : fl.kind === 'toggle' ? (
                  <span className="tog-row">
                    <small className="muted">{fl.hint}</small>
                    <input type="checkbox" role="switch" checked={values[fl.key] === 'yes'} onChange={(e) => set(fl.key, e.target.checked ? 'yes' : '')} />
                  </span>
                ) : (
                  <input
                    type={fl.kind === 'date' ? 'date' : 'text'}
                    inputMode={fl.kind === 'num' ? 'decimal' : undefined}
                    value={values[fl.key] ?? ''}
                    placeholder={fl.ph}
                    required={fl.req}
                    aria-invalid={!!err && fl.req && !(values[fl.key] ?? '').trim()}
                    onChange={(e) => set(fl.key, e.target.value)}
                  />
                )}
              </label>
            ))}
            {priced && (
              <p className="note small fld">{u.f.priced(F.money(priced.price, priced.currency, lang), F.date(priced.date, lang))}</p>
            )}
            {err && <p className="err small fld" role="alert">{err}</p>}
            <div className="modal-foot fld">
              {target.editId ? <button type="button" className="link" onClick={remove}>{u.remove}</button> : <button type="button" className="ghost" onClick={back}>{u.back}</button>}
              <span className="grow" />
              <button type="button" className="ghost" onClick={() => onClose()}>{u.cancel}</button>
              <button type="submit">{target.editId ? u.save : u.add}</button>
            </div>
          </form>
        )}
      </div>
      {newPf && <PortfolioDialog lang={lang} profile={profile} setProfile={setProfile} onClose={(made) => { setNewPf(false); if (made) setPf(made.id) }} />}
    </div>
  )
}
