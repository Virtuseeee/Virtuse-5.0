// Transactions in the CFO Silvia layout. Without data: one card with "Connect an
// account" and "Import manually" side by side. With data: filters, three totals,
// income and spending by month, spending by category and one paged list of bank
// and Bitcoin movements.

import { useMemo, useRef, useState } from 'react'
import { activity, filterActivity, summarize, type Activity, type Period } from '../core/activity'
import * as F from '../core/format'
import type { Profile } from '../core/model'
import { MAIN, type Scope } from '../core/portfolios'
import { Icon, type AddTarget } from './add-asset'
import { Head, type Ctx } from './pages'
import { importTexts, type ImportHandlers } from './parts'
import { PortfolioSelect } from './portfolios'
import { app } from './strings-app'
import { ux } from './strings-ux'

type TCtx = Ctx & ImportHandlers & { full: Profile; scope: Scope; openAdd: (t: AddTarget) => void }
const SIZE = 20
const BANK_ICON = 'M3 10h18M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20h18M12 3l9 5H3z'
const FILE_ICON = 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6'

export function TransactionsPage(p: TCtx) {
  const { lang, profile, openAdd } = p
  const a = app(lang)
  const u = ux(lang)
  const t = u.tx
  const all = useMemo(() => activity(profile), [profile])
  const today = new Date().toISOString().slice(0, 10)
  const [period, setPeriod] = useState<Period>('all')
  const [accountRaw, setAccount] = useState('all')
  const [categoryRaw, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const reset = () => setPage(0)

  // Totals follow the period and the account; the list also follows category and search.
  // A filter left over from other data (demo → own, another portfolio) falls back to "all".
  const accounts = useMemo(() => [...new Set(all.map((r) => r.account))], [all])
  const account = accounts.includes(accountRaw) ? accountRaw : 'all'
  const scoped = useMemo(() => filterActivity(all, { period, account }, today), [all, period, account, today])
  const sum = useMemo(() => summarize(scoped), [scoped])
  const cats = useMemo(() => [...new Set(scoped.map((r) => r.category))], [scoped])
  const category = cats.includes(categoryRaw as never) ? categoryRaw : 'all'
  const rows = useMemo(() => filterActivity(scoped, { category, search }, today), [scoped, category, search, today])
  const pages = Math.max(1, Math.ceil(rows.length / SIZE))
  const cur = Math.min(page, pages - 1)
  const shown = rows.slice(cur * SIZE, cur * SIZE + SIZE)
  const months = sum.months.slice(-12)
  const peak = Math.max(1, ...months.map((m) => Math.max(m.incomeEur, m.spendingEur)))
  const catLabel = (c: string) => (c === 'bitcoin' ? t.bitcoin : a.cats[c] ?? c)
  const clean = (x: string) => x.replace(/\s+/g, ' ').trim()
  const describe = (r: Activity) => (r.source === 'btc' ? `${a.txKinds[r.txKind ?? 'other']} · ${F.btc(r.btc ?? 0, lang)}` : clean(r.description))

  if (all.length === 0) return (<><Head title={a.nav.transactions} lead={t.lead} /><ConnectCard {...p} /></>)

  return (
    <>
      <Head title={a.nav.transactions} lead={t.lead} right={<button onClick={() => openAdd({ side: 'asset', type: 'bank' })}>+ {u.addAccount}</button>} />
      <div className="tx-filters">
        <label className="sel"><select aria-label={t.allAccounts} value={account} onChange={(e) => { setAccount(e.target.value); reset() }}>
          <option value="all">{t.allAccounts}</option>
          {accounts.map((x) => <option key={x} value={x}>{x}</option>)}
        </select></label>
        <label className="sel"><select aria-label={u.periodLabel} value={period} onChange={(e) => { setPeriod(e.target.value as Period); reset() }}>
          {t.periods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></label>
      </div>
      <div className="tx-layout">
        <div className="tx-main">
          <section className="kpis three tx-kpis">
            <div className="kpi acc-green"><span className="k">{t.income}</span><span className="v">{F.eur(sum.incomeEur, lang)}</span></div>
            <div className="kpi acc-pink"><span className="k">{t.spending}</span><span className="v">{F.eur(sum.spendingEur, lang)}</span></div>
            <div className="kpi acc-teal"><span className="k">{t.net}</span><span className={`v ${sum.netEur < 0 ? 'down' : ''}`}>{sum.netEur < 0 ? '−' : ''}{F.eur(Math.abs(sum.netEur), lang)}</span></div>
          </section>
          <section className="card acc-teal tx-chart">
            <div className="card-head"><h2>{t.byMonth}</h2><span className="legend"><i className="in" />{t.income}<i className="out" />{t.spending}</span></div>
            {months.length === 0 ? <p className="muted small">{t.noSpend}</p> : (
              <div className="mbars" role="img" aria-label={t.byMonth}>
                {months.map((m) => (
                  <div key={m.month} className="mbar" title={`${F.month(m.month, lang)}: ${t.income} ${F.eur(m.incomeEur, lang)}, ${t.spending} ${F.eur(m.spendingEur, lang)}`}>
                    <div className="pair"><i className="in" style={{ height: `${(m.incomeEur / peak) * 100}%` }} /><i className="out" style={{ height: `${(m.spendingEur / peak) * 100}%` }} /></div>
                    <span>{F.month(m.month, lang, true)}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="muted small">{t.kpiNote}</p>
          </section>
        </div>
        <section className="card acc-pink tx-cats">
          <h2>{t.byCategory}</h2>
          {sum.byCategory.length === 0 ? <p className="muted small">{t.noSpend}</p> : (
            <ul className="bars">{sum.byCategory.map((c) => (
              <li key={c.key}>
                <button className={`bar-row ${category === c.key ? 'on' : ''}`} aria-pressed={category === c.key} onClick={() => { setCategory(category === c.key ? 'all' : c.key); reset() }}>
                  <span>{catLabel(c.key)}</span><b>{F.eur(c.eur, lang)}</b><em>{F.pct(c.pct, lang)}</em><i><s style={{ width: `${c.pct}%` }} /></i>
                </button>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
      <section className="card table-card acc-teal tx-list">
        <div className="card-head">
          <h2>{t.list}</h2>
          <div className="dash-actions">
            <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); reset() }} placeholder={t.search} aria-label={t.search} />
            <label className="sel"><select aria-label={a.colCat} value={category} onChange={(e) => { setCategory(e.target.value); reset() }}>
              <option value="all">{t.allCats}</option>
              {cats.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
            </select></label>
          </div>
        </div>
        {shown.length === 0 ? <p className="muted">{t.none} <button className="link" onClick={() => { setCategory('all'); setSearch(''); setPeriod('all'); setAccount('all'); reset() }}>{t.clear}</button></p> : (
          <table>
            <thead><tr><th>{a.colDate}</th><th>{a.colDesc}</th><th>{t.colAccount}</th><th>{a.colCat}</th><th className="r">{a.colAmount}</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{F.date(r.date, lang)}</td>
                  <td>{describe(r)}</td>
                  <td>{clean(r.account)}</td>
                  <td><small className={`basis ${r.source === 'btc' ? 'b-btc' : ''}`}>{catLabel(r.category)}</small></td>
                  <td className={`r ${r.amountEur > 0 ? 'up' : ''}`}>{r.amountEur === 0 ? '–' : F.eur(r.amountEur, lang, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows.length > SIZE && (
          <div className="pager">
            <span className="muted small">{t.page(cur * SIZE + 1, Math.min(rows.length, cur * SIZE + SIZE), rows.length)}</span>
            <span className="row"><button className="ghost" disabled={cur === 0} onClick={() => setPage(cur - 1)}>{t.prev}</button><button className="ghost" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>{t.next}</button></span>
          </div>
        )}
      </section>
    </>
  )
}

/** Empty state: connect on the left, read a file on the right. */
function ConnectCard({ lang, mode, go, openAdd, full, scope, onTxs, onBank, onBroker }: TCtx) {
  const u = ux(lang)
  const t = u.tx
  const input = useRef<HTMLInputElement>(null)
  const [note, setNote] = useState('')
  const [over, setOver] = useState(false)
  const [pf, setPf] = useState<string>(scope === 'all' ? MAIN : scope)
  const demo = mode === 'demo'
  const read = async (files: File[]) => {
    const csv = files.filter((f) => /\.csv$/i.test(f.name) || f.type === 'text/csv')
    if (!csv.length) return
    setNote(importTexts(await Promise.all(csv.map((f) => f.text())), lang, { onTxs, onBank: (acc) => onBank(pf === MAIN ? acc : { ...acc, portfolioId: pf }), onBroker: (acc) => onBroker(pf === MAIN ? acc : { ...acc, portfolioId: pf }) }))
  }
  return (
    <section className="card connect2 acc-teal">
      <div className="c2-side">
        <h2>{t.connectTitle}</h2>
        <PortfolioSelect lang={lang} profile={full} value={pf} onChange={setPf} label={u.pf.addTo} />
        <div className="src-grid">
          {u.acct.sources.filter(([k]) => k !== 'csv').map(([k, h, sub]) => (
            <button key={k} type="button" className="src-card" onClick={() => go('data', k === 'bank' ? 'bank-connect' : 'import')}>
              <span className={`src-logo s-${k}`} aria-hidden="true">{k === 'bank' ? <Icon d={BANK_ICON} /> : h.replace(/[^A-Z0-9]/g, '').slice(0, 2) || h.slice(0, 2)}</span>
              <b>{h}</b><small>{sub}</small>
            </button>
          ))}
        </div>
        <p className="or"><span>{u.acct.or}</span></p>
        <button type="button" className="src-card manual" onClick={() => openAdd({ side: 'asset' })}><b>{u.acct.manual}</b><small>{u.acct.manualLead}</small></button>
        <p className="muted small lock">{t.secure} <button className="link" onClick={() => go('data', 'leaves')}>({t.moreSecure})</button></p>
      </div>
      <div className="c2-or" aria-hidden="true"><span>{u.acct.or}</span></div>
      <div className="c2-side">
        <h2>{t.importTitle}</h2>
        <div
          className={`drop2 ${over ? 'over' : ''} ${demo ? 'off' : ''}`}
          onDragOver={(e) => { e.preventDefault(); if (!demo) setOver(true) }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (!demo) void read([...e.dataTransfer.files]) }}
        >
          <Icon d={FILE_ICON} />
          <b>{t.drop}</b>
          <p className="muted small">{t.dropLead}</p>
          <button className="ghost" disabled={demo} onClick={() => input.current?.click()}>{t.choose}</button>
          <input ref={input} type="file" accept=".csv,text/csv" multiple hidden onChange={async (e) => { await read([...(e.target.files ?? [])]); e.target.value = '' }} />
        </div>
        {demo && <p className="muted small">{t.demo}</p>}
        {note && <p className="note small" role="status">{note}</p>}
        <p className="small fmt"><b>{t.formats}</b></p>
        <p className="small fmt"><b>{t.fmtCsv[0]}</b> <span className="muted">{t.fmtCsv[1]}</span></p>
        <p className="small fmt"><b>{t.fmtExp[0]}</b> <span className="muted">{t.fmtExp[1]}</span></p>
      </div>
    </section>
  )
}
