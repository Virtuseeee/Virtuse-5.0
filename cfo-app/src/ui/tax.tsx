// Taxes. First tab: the "Tax estimate calculation" from CFO Silvia's Tax Impact
// card (gain if sold today, per asset). Second tab: Bitcoin sales by year under
// the Slovak rules. Estimates from the user's own data; not a tax return.

import { useMemo, useState } from 'react'
import * as F from '../core/format'
import { SK_SOURCES, skTaxYears } from '../core/tax-sk'
import { unrealized } from '../core/unrealized'
import type { AddTarget } from './add-asset'
import { Head, type Ctx } from './pages'
import { BOOK } from './parts'
import { app } from './strings-app'
import { ux } from './strings-ux'

export function TaxPage(p: Ctx & { openAdd: (t: AddTarget) => void }) {
  const { lang, profile, price, o, openAdd } = p
  const a = app(lang)
  const t = ux(lang).taxp
  const [tab, setTab] = useState(0)
  const u = useMemo(() => unrealized(profile, price, BOOK, o), [profile, price, o])
  const eur2 = (n: number) => F.eur(n, lang, 2)
  const year = new Date().getFullYear()
  const sold = useMemo(() => skTaxYears(profile.txs).find((y) => y.year === year), [profile.txs, year])
  const soldTax = sold && sold.incomeTaxEur !== null ? sold.incomeTaxEur + (sold.healthEur ?? 0) : null
  const sign = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${F.eur(Math.abs(n), lang)}`
  const totalGain = u.rows.reduce((s, r) => s + r.gainEur, 0)
  return (
    <>
      <Head title={a.nav.tax} lead={a.titles.tax} sub={a.taxLead} />
      <div className="tabs-line" role="tablist">
        {t.tabs.map((x, i) => <button key={x} role="tab" aria-selected={i === tab} className={i === tab ? 'on' : ''} onClick={() => setTab(i)}>{x}</button>)}
      </div>
      {tab === 0 && (
        <>
          {soldTax !== null && sold && (
            <section className="card acc-teal tax-sold">
              <h2>{t.soldTitle(year)}</h2>
              <p className="muted">{t.soldLead(year)}</p>
              <div className="est-two">
                <div><span className="k">{t.soldGain}</span><b>{eur2(sold.baseEur)}</b></div>
                <div className="r"><span className="k">{t.soldTax}</span><b>{eur2(soldTax)}</b></div>
              </div>
              <p className="small"><button className="link" onClick={() => setTab(1)}>{t.tabs[1]} →</button></p>
            </section>
          )}
          <section className="card acc-blue tax-est">
            <h2>{t.estTitle}</h2>
            <p className="muted">{t.estLead}</p>
            <p className="muted small">{ux(lang).taxCheck}</p>
            <div className="est-two">
              <div><span className="k">{t.adjusted}</span><b>{F.eur(u.adjustedNetWorthEur, lang)}</b><small className="muted">{u.taxEur > 0 ? t.adjustedSub(F.eur(o.netWorthEur, lang)) : t.sameNet}</small></div>
              <div className="r"><span className="k">{t.total}</span><b>{eur2(u.taxEur)}</b><small className="muted">{u.btcGainEur > 0 ? t.totalSub(F.eur(u.btcGainEur, lang)) : t.totalNone}</small></div>
            </div>
            {u.taxEur === 0 && totalGain > 0 && <p className="note small">{t.whyZero(sign(totalGain))}</p>}
            <h3>{t.byAsset}</h3>
            {u.rows.length === 0 ? (
              <div className="empty-w"><h3>{t.noCost}</h3><p className="muted small">{t.noCostLead}</p><button className="ghost" onClick={() => openAdd({ side: 'asset' })}>{ux(lang).addAsset}</button></div>
            ) : (
              <div className="table-wrap" tabIndex={0} role="region" aria-label={t.byAsset}>
                <table className="boxed">
                  <thead><tr><th>{t.colAsset}</th><th className="r">{t.colValue}</th><th className="r">{t.colCost}</th><th className="r">{t.colGain}</th><th className="r">{t.colTax}</th></tr></thead>
                  <tbody>
                    {u.rows.map((r) => (
                      <tr key={r.key}>
                        <td><b>{r.label}</b><small className="basis">{[t.kinds[r.kind], r.where].filter(Boolean).join(' · ')}</small></td>
                        <td className="r">{F.eur(r.valueEur, lang)}</td>
                        <td className="r">{F.eur(r.costEur, lang)}</td>
                        <td className={`r ${r.gainEur < 0 ? 'down' : 'up'}`}>{sign(r.gainEur)}</td>
                        <td className="r">{r.taxEur === null ? <span className="muted" title={t.noTaxTip}>–</span> : eur2(r.taxEur)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr><td><b>{t.sum}</b></td><td /><td /><td className="r"><b>{sign(totalGain)}</b></td><td className="r"><b>{eur2(u.taxEur)}</b></td></tr></tfoot>
                </table>
              </div>
            )}
          </section>
          <section className="card acc-yellow">
            <h2>{t.howTitle}</h2>
            <ul className="assume">{t.how.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        </>
      )}
      {tab === 1 && <SalesTab {...p} />}
      <TaxSources lang={lang} />
    </>
  )
}

function TaxSources({ lang }: { lang: F.Lang }) {
  const a = app(lang)
  const sources = [SK_SOURCES.rates, SK_SOURCES.crypto, SK_SOURCES.filing, SK_SOURCES.health]
  return (
    <section className="card acc-blue">
      <h2>{a.taxSources}</h2>
      <ul className="guides">{sources.map((u, i) => <li key={u}><a href={u} target="_blank" rel="noopener">{a.taxSourceLabels[i]} ↗</a></li>)}</ul>
    </section>
  )
}

function SalesTab({ lang, profile, go }: Ctx) {
  const a = app(lang)
  const years = useMemo(() => skTaxYears(profile.txs), [profile.txs])
  const [sel, setSel] = useState(0)
  const y = years[Math.min(sel, Math.max(0, years.length - 1))]
  const withheld = profile.brokers.filter((b) => b.taxWithheldEur > 0)
  const eur2 = (n: number) => F.eur(n, lang, 2)
  return (
    <>
      {years.length === 0 ? (
        <div className="card empty-state"><p className="muted">{a.taxNoSales}</p><button onClick={() => go('data')}>{a.emptyCta}</button></div>
      ) : (
        <>
          {years.length > 1 && (
            <div className="seg tabs-years">
              {years.map((x, i) => <button key={x.year} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>{x.year}</button>)}
            </div>
          )}
          <section className="kpis">
            <div className="kpi acc-blue"><span className="k">{a.taxProceeds} {y.year}</span><span className="v">{eur2(y.proceedsEur)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxCost}</span><span className="v">{eur2(y.costEur)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxNet}</span><span className={`v ${y.netEur < 0 ? 'down' : ''}`}>{eur2(y.netEur)}</span></div>
            <div className="kpi acc-blue"><span className="k">{a.taxBase}</span><span className="v">{eur2(y.baseEur)}</span><span className="s">{a.taxBaseSub}</span></div>
          </section>
          <section className="dash-grid">
            <div className="card span2 acc-blue">
              <h2>{a.taxTotal}</h2>
              {y.incomeTaxEur !== null ? (
                <>
                  <div className="lrow"><span>{a.taxIncome}</span><b>{eur2(y.incomeTaxEur)}</b></div>
                  {y.healthEur !== null && <div className="lrow"><span>{a.taxHealth(F.pct((y.healthRate ?? 0) * 100, lang, 0))}</span><b>{eur2(y.healthEur)}</b></div>}
                  <div className="lrow strong total"><span>{a.taxTotal}</span><b>{eur2(y.incomeTaxEur + (y.healthEur ?? 0))}</b></div>
                  <p className="muted small">{a.taxBandsNote(y.year, y.bandsComputed)}</p>
                </>
              ) : (
                <>
                  {y.healthEur !== null && <div className="lrow"><span>{a.taxHealth(F.pct((y.healthRate ?? 0) * 100, lang, 0))}</span><b>{eur2(y.healthEur)}</b></div>}
                  <p className="muted small">{a.taxNoBands}</p>
                </>
              )}
              <p className="due">{a.taxDue(F.date(y.dueDate, lang))}</p>
            </div>
            <div className="card span2 acc-yellow">
              <h2>{a.taxAssumptions}</h2>
              <ul className="assume">{a.taxAssumptionList.map((x) => <li key={x}>{x}</li>)}</ul>
              {y.uncoveredBtc > 1e-9 && <p className="warn-line">{a.taxUncovered(F.btc(y.uncoveredBtc, lang))}</p>}
            </div>
          </section>
          <section className="card table-card acc-blue" style={{ marginTop: 14 }}>
            <h2>{a.taxSales} {y.year}</h2>
            <table>
              <thead><tr><th>{a.colDate}</th><th className="r">BTC</th><th className="r">{a.colProceeds}</th><th className="r">{a.colCost}</th><th className="r">{a.colGain}</th></tr></thead>
              <tbody>
                {y.sales.map((x) => (
                  <tr key={x.time}>
                    <td>{F.date(x.time, lang)}</td>
                    <td className="r">{F.btc(x.btc, lang).replace(' BTC', '')}</td>
                    <td className="r">{eur2(x.proceedsEur)}</td>
                    <td className="r">{eur2(x.costEur)}</td>
                    <td className={`r ${x.gainEur < 0 ? 'down' : 'up'}`}>{eur2(x.gainEur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
      {withheld.length > 0 && (
        <section className="card acc-blue">
          <h2>{a.taxWithheld}</h2>
          <ul className="items">{withheld.map((b) => <li key={b.source} className="two"><span>{b.source.toUpperCase()}{b.period && <small className="basis">{b.period}</small>}</span><b>{eur2(b.taxWithheldEur)}</b></li>)}</ul>
        </section>
      )}
    </>
  )
}

