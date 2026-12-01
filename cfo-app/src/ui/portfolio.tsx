// Portfolios in the CFO Silvia layout: Overview (totals, breakdowns and the
// add picker), Accounts, Assets and Liabilities. Hand-entered items open their
// form on click.

import { useMemo, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { bankBalance } from '../core/bank'
import { BROKER_NAMES } from '../core/brokers'
import { portfolioRows, type PortfolioRow } from '../core/holdings'
import { ASSET_CATEGORIES, assetCategories, debtCategories, debtType, DEBT_TYPES, manualType, manualValueEur, type AssetCategory } from '../core/manual'
import type { ManualAsset, Profile } from '../core/model'
import { MAIN, portfolioOf, portfolios, type Scope } from '../core/portfolios'
import { revalue } from '../core/prices'
import { Icon, TypePicker, typeIcon, type AddTarget, type Side } from './add-asset'
import { BOOK } from './parts'
import { PortfolioSelect, pfName } from './portfolios'
import { dayClass, signed, type Ctx } from './pages'
import { strings } from './strings'
import { app } from './strings-app'
import { ux, type Opt } from './strings-ux'

type PCtx = Ctx & { tab: number; setTab: (n: number) => void; openAdd: (t: AddTarget) => void; full: Profile; scope: Scope; setScope: (s: Scope) => void; newPortfolio: () => void; editPortfolio: (id: string) => void }

const catOf = (a: ManualAsset): AssetCategory => {
  const t = manualType(a)
  if (t === 'bank') return a.assetClass === 'stocks' ? 'public' : 'cash'
  if (t === 'other') return a.assetClass === 'pension' ? 'pension' : 'other'
  return t
}
const optLabel = (opts: Opt[], v?: string) => opts.find((o) => o[0] === v)?.[1]

function detailLine(a: ManualAsset, lang: Lang): string {
  const u = ux(lang)
  const d = a.detail ?? {}
  const o = u.opts
  const parts = [
    optLabel(o.accountType, d.accountType), d.institution, optLabel(o.propertyType, d.propertyType), d.city, optLabel(o.vehicleType, d.vehicleType), d.year,
    optLabel(o.custody, d.custody), a.btc ? F.btc(a.btc, lang) : '', a.symbol && a.quantity ? `${F.qty(a.quantity, lang)} × ${a.symbol}` : a.symbol,
    optLabel(o.privType, d.privType), optLabel(o.metal, d.metal), d.weight ? `${d.weight} g` : '', optLabel(o.collType, d.collType), optLabel(o.otherType, d.otherType),
    a.ownershipPct !== undefined && a.ownershipPct < 100 ? `${u.share} ${F.pct(a.ownershipPct, lang, 0)}` : '', d.primary ? u.f.primary : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

export function PortfolioPage(p: PCtx) {
  const { lang, tab, setTab } = p
  const u = ux(lang)
  const a = app(lang)
  return (
    <>
      <header className="page-head">
        <div><h1>{u.portfolios}</h1><p className="lead">{a.titles.portfolio}</p></div>
        <div className="dash-actions">
          <PortfolioSelect lang={lang} profile={p.full} value={p.scope} onChange={p.setScope} onNew={p.newPortfolio} all />
          <button className="ghost" onClick={() => p.editPortfolio(p.scope === 'all' ? MAIN : p.scope)}>{u.pf.editTitle}</button>
          <button onClick={p.newPortfolio}>+ {u.pf.newTitle}</button>
        </div>
      </header>
      {portfolios(p.full).length > 1 && p.scope === 'all' && (
        <div className="pf-chips">
          {portfolios(p.full).map((x) => (
            <button key={x.id} className="pf-chip" onClick={() => p.setScope(x.id)}>
              <span className={`pf-dot ${x.owner}`} aria-hidden="true">{pfName(x, lang).slice(0, 2).toUpperCase()}</span>
              <span><b>{pfName(x, lang)}</b><small>{x.owner === 'entity' ? u.pf.entityTypes[x.type] ?? u.pf.company : u.pf.personTypes[x.type] ?? u.pf.personal}</small></span>
            </button>
          ))}
        </div>
      )}
      <div className="tabs-line" role="tablist">
        {a.tabsPortfolio.map((x, i) => <button key={x} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>{x}</button>)}
      </div>
      {tab === 0 && <OverviewTab {...p} />}
      {tab === 1 && <AccountsTab {...p} />}
      {tab === 2 && <AssetsTab {...p} />}
      {tab === 3 && <DebtsTab {...p} />}
      <footer className="foot">{strings(lang).foot}</footer>
    </>
  )
}

function OverviewTab({ lang, profile, price, o, openAdd, setTab }: PCtx) {
  const u = ux(lang)
  const [side, setSide] = useState<Side>('asset')
  const cats = useMemo(() => assetCategories(profile, price, BOOK, o.bitcoin.valueEur), [profile, price, o.bitcoin.valueEur])
  const debts = debtCategories(profile)
  return (
    <>
      {(cats.length > 0 || debts.length > 0) && (
        <>
          <section className="kpis three">
            <div className="kpi acc-orange"><span className="k">{u.tiles.net}</span><span className="v">{F.eur(o.netWorthEur, lang)}</span></div>
            <button className="kpi clickable acc-blue" onClick={() => setTab(2)}><span className="k">{u.tiles.assets(cats.reduce((s, c) => s + c.count, 0))}</span><span className="v">{F.eur(o.assetsEur, lang)}</span></button>
            <button className="kpi clickable acc-indigo" onClick={() => setTab(3)}><span className="k">{u.tiles.debts}</span><span className="v">{o.liabilitiesEur > 0 ? '−' : ''}{F.eur(o.liabilitiesEur, lang)}</span></button>
          </section>
          <section className="dash2">
            <div className="w acc-orange"><section className="card">
              <h2>{u.widgets.assets}</h2>
              <ul className="bars">{cats.map((c) => (
                <li key={c.key}><button className="bar-row" onClick={() => setTab(2)}><span>{u.categories[c.key]}</span><b>{F.eur(c.valueEur, lang)}</b><em>{F.pct(c.pct, lang)}</em><i><s style={{ width: `${c.pct}%` }} /></i></button></li>
              ))}</ul>
            </section></div>
            <div className="w acc-indigo"><section className="card">
              <h2>{u.widgets.debts}</h2>
              {debts.length === 0 ? <p className="muted small">{u.noDebtsLead}</p> : (
                <ul className="bars">{debts.map((c) => (
                  <li key={c.key}><button className="bar-row" onClick={() => setTab(3)}><span>{u.debtTypes[c.key][0]}</span><b>−{F.eur(c.valueEur, lang)}</b><em>{F.pct(c.pct, lang)}</em><i><s style={{ width: `${c.pct}%` }} /></i></button></li>
                ))}</ul>
              )}
            </section></div>
          </section>
        </>
      )}
      <section className="card acc-green">
        <TypePicker lang={lang} side={side} setSide={setSide} onPick={(t) => openAdd({ side, type: t })} />
      </section>
    </>
  )
}

function AccountsTab({ lang, profile, price, openAdd, go, full, setProfile }: PCtx) {
  const u = ux(lang)
  const many = portfolios(full).length > 1
  const move = (kind: 'banks' | 'brokers', key: string, to: string) => setProfile((p) => ({
    ...p,
    banks: kind === 'banks' ? (p.banks ?? []).map((b) => (b.id === key ? { ...b, portfolioId: to === MAIN ? undefined : to } : b)) : p.banks,
    brokers: kind === 'brokers' ? p.brokers.map((b) => (b.source === key ? { ...b, portfolioId: to === MAIN ? undefined : to } : b)) : p.brokers,
  }))
  const g = u.accountsGroups
  const banks = profile.banks ?? []
  const manual = profile.manualAssets.filter((m) => manualType(m) === 'bank')
  const btcTyped = profile.manualAssets.filter((m) => manualType(m) === 'bitcoin')
  const krakenBtc = profile.txs.length ? Math.max(0, profile.txs.reduce((s, x) => s + (x.kind === 'buy' ? x.btc - x.feeBtc : x.kind === 'sell' ? -(x.btc + x.feeBtc) : -x.feeBtc), 0)) : 0
  const empty = !banks.length && !manual.length && !profile.brokers.length && !btcTyped.length && !profile.txs.length
  return (
    <>
      <div className="row between"><span /><button onClick={() => openAdd({ side: 'asset', type: 'bank' })}>+ {u.addAccount}</button></div>
      {empty && <section className="card"><p className="muted">{u.noAccounts}</p></section>}
      {banks.length > 0 && (
        <AccGroup title={g.banks} acc="teal" total={bankBalance(banks)} lang={lang}>
          {banks.map((b) => <li key={b.id} className="acc-row"><span><b>{b.name}</b><small className="basis">{b.link ? `${u.srcLinked} · ${b.link.bank}` : u.srcStatement} · {b.txs.length} tx</small></span>{many && <PortfolioSelect lang={lang} profile={full} value={portfolioOf(b, full)} onChange={(v) => move('banks', b.id, v)} />}<b>{F.eur(b.balanceEur ?? 0, lang)}</b></li>)}
        </AccGroup>
      )}
      {profile.brokers.length > 0 && (
        <AccGroup title={g.brokers} acc="blue" total={profile.brokers.reduce((s, b) => { const r = revalue(b, BOOK).account; return s + r.investedValueEur + r.cashEur }, 0)} lang={lang}>
          {profile.brokers.map((b) => { const r = revalue(b, BOOK); return <li key={b.source} className="acc-row"><span><b>{BROKER_NAMES[b.source]}</b><small className="basis">{u.srcImport} · {r.holdings.length} ×</small></span>{many && <PortfolioSelect lang={lang} profile={full} value={portfolioOf(b, full)} onChange={(v) => move('brokers', b.source, v)} />}<b>{F.eur(r.account.investedValueEur + r.account.cashEur, lang)}</b></li> })}
        </AccGroup>
      )}
      {(krakenBtc > 0 || btcTyped.length > 0) && (
        <AccGroup title={g.exchanges} acc="orange" total={(krakenBtc + btcTyped.reduce((s, m) => s + (m.btc ?? 0), 0)) * price} lang={lang}>
          {krakenBtc > 0 && <li className="acc-row"><span><b>Kraken</b><small className="basis">{u.srcImport} · {F.btc(krakenBtc, lang)}</small></span><b>{F.eur(krakenBtc * price, lang)}</b></li>}
          {btcTyped.map((m) => <ManualRow key={m.id} m={m} lang={lang} price={price} onClick={() => openAdd({ side: 'asset', editId: m.id })} />)}
        </AccGroup>
      )}
      {manual.length > 0 && (
        <AccGroup title={g.manual} acc="green" total={manual.reduce((s, m) => s + manualValueEur(m, price, BOOK), 0)} lang={lang}>
          {manual.map((m) => <ManualRow key={m.id} m={m} lang={lang} price={price} onClick={() => openAdd({ side: 'asset', editId: m.id })} />)}
        </AccGroup>
      )}
      <p className="muted small"><button className="link" onClick={() => go('data')}>{ux(lang).bankImport[0]} →</button></p>
    </>
  )
}

function AccGroup({ title, acc, total, lang, children }: { title: string; acc: string; total: number; lang: Lang; children: React.ReactNode }) {
  return (
    <section className={`card acc-${acc}`}>
      <div className="card-head"><h2>{title}</h2><b className="tot">{F.eur(total, lang)}</b></div>
      <ul className="items">{children}</ul>
    </section>
  )
}

function ManualRow({ m, lang, price, onClick }: { m: ManualAsset; lang: Lang; price: number; onClick: () => void }) {
  const u = ux(lang)
  return (
    <li className="acc-row">
      <button className="row-btn" onClick={onClick} aria-label={`${u.edit}: ${m.name}`}>
        <Icon d={typeIcon('asset', manualType(m))} />
        <span><b>{m.name}</b><small className="basis">{detailLine(m, lang) || u.srcManual}</small></span>
        <b>{F.eur(manualValueEur(m, price, BOOK), lang)}</b>
      </button>
    </li>
  )
}

function AssetsTab({ lang, profile, price, o, openAdd }: PCtx) {
  const u = ux(lang)
  const a = app(lang)
  const t = strings(lang)
  const rows = useMemo(() => portfolioRows(profile, price, BOOK, o.assetsEur), [profile, price, o.assetsEur])
  const cats = useMemo(() => assetCategories(profile, price, BOOK, o.bitcoin.valueEur), [profile, price, o.bitcoin.valueEur])
  const basisLabel = (r: PortfolioRow) => (r.basis === 'btc' ? a.basisBtc : t.basis[r.basis])
  const byCat = (c: AssetCategory) => profile.manualAssets.filter((m) => catOf(m) === c && manualType(m) !== 'bitcoin' && !(manualType(m) === 'public' && rows.some((r) => r.key === `manual:${m.id}`)))
  return (
    <>
      <div className="row between"><span className="muted small">{a.allAssets}: <b>{F.eur(o.assetsEur, lang)}</b></span><button onClick={() => openAdd({ side: 'asset' })}>+ {u.addAsset}</button></div>
      {rows.length > 0 && (
        <section className="card table-card acc-green">
          <h2>{u.holdingsTitle}</h2>
          <table>
            <thead><tr><th>{a.colName}</th><th>{a.colWhere}</th><th className="r">{a.colQty}</th><th className="r">{a.colValue}</th><th className="r">{a.colShare}</th><th className="r">{a.colDay}</th><th>{a.colBasis}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className={r.key.startsWith('manual:') ? 'clickable' : ''} onClick={r.key.startsWith('manual:') ? () => openAdd({ side: 'asset', editId: r.key.slice(7) }) : undefined}>
                  <td><b>{r.symbol}</b>{r.name && <small className="basis">{r.name}</small>}</td>
                  <td>{r.where}</td>
                  <td className="r">{r.symbol === 'BTC' ? F.btc(r.quantity, lang) : F.qty(r.quantity, lang)}</td>
                  <td className="r"><b>{F.eur(r.valueEur, lang)}</b></td>
                  <td className="r">{F.pct(r.sharePct, lang)}</td>
                  <td className={`r ${dayClass(r.changePct)}`}>{r.changePct === undefined ? '–' : signed(r.changePct, lang)}</td>
                  <td><small className={`basis b-${r.basis}`}>{basisLabel(r)}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
          {profile.manualAssets.some((m) => manualType(m) === 'bitcoin') && (
            <ul className="items sub">{profile.manualAssets.filter((m) => manualType(m) === 'bitcoin').map((m) => <ManualRow key={m.id} m={m} lang={lang} price={price} onClick={() => openAdd({ side: 'asset', editId: m.id })} />)}</ul>
          )}
        </section>
      )}
      {ASSET_CATEGORIES.map((c) => {
        const list = byCat(c)
        const slice = cats.find((x) => x.key === c)
        if (!list.length) return null
        return (
          <section key={c} className="card acc-blue">
            <div className="card-head"><h2>{u.categories[c]}</h2><b className="tot">{F.eur(list.reduce((s, m) => s + manualValueEur(m, price, BOOK), 0), lang)}{slice && <small className="basis"> · {F.pct(slice.pct, lang)}</small>}</b></div>
            <ul className="items">{list.map((m) => <ManualRow key={m.id} m={m} lang={lang} price={price} onClick={() => openAdd({ side: 'asset', editId: m.id })} />)}</ul>
          </section>
        )
      })}
      {rows.length === 0 && profile.manualAssets.length === 0 && (
        <section className="card"><p className="muted">{u.noAssetsLead}</p></section>
      )}
    </>
  )
}

function DebtsTab({ lang, profile, o, openAdd }: PCtx) {
  const u = ux(lang)
  const a = app(lang)
  const t = strings(lang)
  return (
    <>
      <div className="row between"><span className="muted small">{a.allLiabilities}: <b>{F.eur(o.liabilitiesEur, lang)}</b></span><button onClick={() => openAdd({ side: 'liability' })}>+ {u.addLiability}</button></div>
      {profile.liabilities.length === 0 && <section className="card"><p className="muted">{u.noDebtsLead}</p></section>}
      {DEBT_TYPES.map((dt) => {
        const list = profile.liabilities.filter((l) => debtType(l) === dt)
        if (!list.length) return null
        return (
          <section key={dt} className="card acc-indigo">
            <div className="card-head"><h2>{u.debtTypes[dt][0]}</h2><b className="tot down">−{F.eur(list.reduce((s, l) => s + l.balanceEur, 0), lang)}</b></div>
            <ul className="items">{list.map((l) => {
              const kindLabel = optLabel(u.opts.loanKind, l.detail?.loanKind) ?? optLabel(u.opts.otherDebt, l.detail?.otherDebt) ?? (dt === 'mortgage_loan' ? t.debtKinds[l.kind] : '')
              const line = [kindLabel, l.detail?.issuer, l.ratePct !== undefined ? `${u.rateShort} ${F.pct(l.ratePct, lang, 2)}` : '', l.monthlyEur ? `${F.eur(l.monthlyEur, lang)} ${u.perMonth}` : '', l.detail?.endDate ? F.date(l.detail.endDate, lang) : ''].filter(Boolean).join(' · ')
              return (
                <li key={l.id} className="acc-row">
                  <button className="row-btn" onClick={() => openAdd({ side: 'liability', editId: l.id })} aria-label={`${u.edit}: ${l.name}`}>
                    <Icon d={typeIcon('liability', dt)} />
                    <span><b>{l.name}</b><small className="basis">{line}</small></span>
                    <b className="down">−{F.eur(l.balanceEur, lang)}</b>
                  </button>
                </li>
              )
            })}</ul>
          </section>
        )
      })}
    </>
  )
}
