// Overview in the CFO Silvia layout: greeting bar (period, Customize, + Add),
// four headline tiles, then cards the user can hide and reorder. Facts from the
// user's own numbers only: no forecasts, no buy/sell advice.

import { useMemo, useState } from 'react'
import { SUGGESTED } from '../core/ask'
import { cashFlow, type Category } from '../core/bank'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { dayMoveEur, portfolioRows } from '../core/holdings'
import { btcHistory } from '../core/history'
import { assetCategories, debtCategories, manualBtc } from '../core/manual'
import { toEur } from '../core/prices'
import { skTaxYears } from '../core/tax-sk'
import { unrealized } from '../core/unrealized'
import { FLAGS } from '../core/flags'
import type { AddTarget } from './add-asset'
import { Spark, issueUrl, newsUrl, useBtc90, useIssues, usePulse } from './brief'
import { Fact, BOOK, priceLabel, type PriceSrc } from './parts'
import { HistoryCard, RadarRow, dayClass, signed, type Ctx } from './pages'
import { strings } from './strings'
import { app } from './strings-app'
import { ux } from './strings-ux'

import { changeOver, monthEnd, type Period } from '../core/periods'
import { SETUP_STEPS, setupDone } from '../core/setup'
import { useEscape } from './hooks'
export type WidgetId = 'setup' | 'radar' | 'ask' | 'assets' | 'debts' | 'tax' | 'movers' | 'market' | 'news' | 'recent' | 'upcoming' | 'runway' | 'spending' | 'watchlist' | 'history' | 'bitcoin'
const ALL: WidgetId[] = ['setup', 'radar', 'ask', 'assets', 'debts', 'tax', 'movers', 'market', 'news', 'recent', 'upcoming', 'runway', 'spending', 'watchlist', 'history', 'bitcoin']
const WIDE: WidgetId[] = ['setup', 'radar', 'history']
const ACC: Record<WidgetId, string> = { setup: 'yellow', radar: 'pink', ask: 'purple', assets: 'orange', debts: 'indigo', tax: 'blue', movers: 'green', market: 'blue', news: 'orange', recent: 'teal', upcoming: 'yellow', runway: 'teal', spending: 'pink', watchlist: 'green', history: 'orange', bitcoin: 'orange' }
const MARKET = ['BTC', 'SXR8', 'VWCE', 'IWDA', 'EQQQ', 'EIMI']
const KEY = 'vcfo-dash'

interface Layout { order: WidgetId[]; hidden: WidgetId[] }
function readLayout(): Layout {
  try {
    const l = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Layout | null
    if (l && Array.isArray(l.order)) return { order: [...l.order.filter((w) => ALL.includes(w)), ...ALL.filter((w) => !l.order.includes(w))], hidden: (l.hidden ?? []).filter((w) => ALL.includes(w)) }
  } catch { /* storage blocked */ }
  return { order: ALL, hidden: [] }
}
function saveLayout(l: Layout) {
  try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* storage blocked */ }
}

export type DashCtx = Ctx & {
  onAsk: (q: string, m?: 'chat' | 'radar') => void
  setup: { vault: boolean; docs: boolean; research: boolean; wrote: boolean }
  openSupport: () => void
  openAdd: (t: AddTarget) => void
  openPortfolio: (tab: number) => void
}

export function DashboardPage(props: DashCtx) {
  const { lang, profile, price, o, mode, go, openAdd } = props
  const u = ux(lang)
  const [period, setPeriod] = useState<Period>('1d')
  const [layout, setLayoutState] = useState<Layout>(readLayout)
  const [custom, setCustom] = useState(false)
  const setLayout = (l: Layout) => { setLayoutState(l); saveLayout(l) }
  const today = new Date().toISOString().slice(0, 10)

  const rows = useMemo(() => portfolioRows(profile, price, BOOK, o.assetsEur), [profile, price, o.assetsEur])
  const cats = useMemo(() => assetCategories(profile, price, BOOK, o.bitcoin.valueEur), [profile, price, o.bitcoin.valueEur])
  const cash = cats.find((c) => c.key === 'cash')?.valueEur ?? 0
  const assetCount = cats.reduce((s, c) => s + c.count, 0)

  // Net worth line: Bitcoin at month-end prices, everything else at today's value.
  // Daily snapshots of own data replace it once there are enough of them.
  const series = useMemo(() => {
    const snaps = profile.snapshots ?? []
    if (mode === 'own' && snaps.length >= 2) return snaps.map((s) => ({ date: s.date, net: s.netWorthEur, assets: s.assetsEur }))
    const pts = btcHistory(profile.txs, BOOK.btcMonthlyEur, today, profile.extraBtc + manualBtc(profile))
    const otherAssets = o.assetsEur - o.bitcoin.valueEur
    return pts.map((p) => ({ date: monthEnd(p.month, today), net: p.valueEur + otherAssets - o.liabilitiesEur, assets: p.valueEur + otherAssets }))
  }, [profile, mode, o, today])
  const change = (pick: 'net' | 'assets'): number | null => {
    if (period === '1d') return rows.length ? rows.reduce((s, r) => s + dayMoveEur(r), 0) : null
    // Longer periods: today's total against the dated point nearest to the start of the period.
    return changeOver(series.map((s) => ({ date: s.date, value: s[pick] })), pick === 'net' ? o.netWorthEur : o.assetsEur, period, today)
  }
  const hasData = o.assetsEur > 0 || o.liabilitiesEur > 0

  const steps = setupSteps(props)
  const empty = (w: WidgetId) => (w === 'setup' && steps.every((x) => x.done)) || (w === 'bitcoin' && o.bitcoin.btc <= 0)
  const visible = layout.order.filter((w) => !layout.hidden.includes(w) && !empty(w))
  // Two equal columns like CFO Silvia: cards pair up, and one left alone takes the full row.
  const full = new Set<WidgetId>()
  let open: WidgetId | null = null
  for (const w of visible) {
    if (WIDE.includes(w)) { full.add(w); if (open) full.add(open); open = null } else if (open) open = null
    else open = w
  }
  if (open) full.add(open)
  return (
    <>
      <header className="dash-bar">
        <h1 className="welcome">{u.welcome(mode === 'demo' ? 'Anna' : '')}</h1>
        <div className="dash-actions">
          <label className="sel">
            <select aria-label={u.periodLabel} value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {u.periods.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <button className="ghost" onClick={() => setCustom(true)}>{u.customize}</button>
          <button onClick={() => openAdd({ side: 'asset' })}>+ {u.addAsset}</button>
          <button className="ghost" onClick={() => openAdd({ side: 'liability' })}>+ {u.addLiability}</button>
        </div>
      </header>
      {mode === 'demo' && <p className="muted small demo-line">{strings(lang).demoBanner}</p>}

      <div className={`veil-wrap ${hasData ? '' : 'veiled'}`}>
        {hasData ? (
          <section className="tiles4">
            <HeadTile lang={lang} acc="orange" label={u.tiles.net} of={u.pctOf.net} value={o.netWorthEur} change={change('net')} spark={series.map((s) => s.net)} onClick={() => props.openPortfolio(0)} />
            <HeadTile lang={lang} acc="blue" label={u.tiles.assets(assetCount)} of={u.pctOf.assets} value={o.assetsEur} change={change('assets')} spark={series.map((s) => s.assets)} onClick={() => props.openPortfolio(2)} />
            <HeadTile lang={lang} acc="teal" label={u.tiles.cash} value={cash} change={null} onClick={() => props.openPortfolio(1)} />
            <HeadTile lang={lang} acc="indigo" label={u.tiles.debts} value={o.liabilitiesEur} change={null} negative onClick={() => props.openPortfolio(3)} />
          </section>
        ) : (
          <>
            {/* Made-up figures behind the blur, only to show what the tiles look like. */}
            <section className="tiles4 veil" aria-hidden="true">
              {([['orange', u.tiles.net, 356500, 8280, SAMPLE_UP], ['blue', u.tiles.assets(3), 410000, 9100, SAMPLE_UP], ['teal', u.tiles.cash, 32000, null, null], ['indigo', u.tiles.debts, 53500, null, null]] as const).map(([acc, label, v, ch, sp]) => (
                <div key={label} className={`kpi head-tile acc-${acc}`}>
                  <span className="k">{label}</span><span className="v">{F.eur(v, lang)}</span>
                  <span className={`s ${ch ? 'up' : 'dimmed'}`}>{ch ? `+${F.eur(ch, lang)}` : '–'}</span>
                  {sp && <Spark values={[...sp]} h={40} />}
                </div>
              ))}
            </section>
            <div className="veil-cta">
              <h2>{u.blur.net}</h2>
              <p className="muted">{u.blur.netLead}</p>
              <div className="row"><button onClick={() => openAdd({ side: 'asset', type: 'bank' })}>{u.blur.connectAccount}</button><button className="ghost" onClick={() => openAdd({ side: 'asset' })}>{u.blur.byHand}</button></div>
            </div>
          </>
        )}
      </div>
      {hasData && o.bitcoin.btc > 0 && <p className="muted small snap-note price-note" role="status">{u.btcPriceNote(F.eur(props.price, lang), priceLabel(props.priceSrc, lang))}{props.pricePending ? ` ${u.btcPriceWait}` : ''}</p>}
      {hasData && <p className="muted small snap-note">{u.changeNote} {u.seriesNote}</p>}

      <section className="dash2">
        {visible.map((w) => {
          return <div key={w} className={`w ${full.has(w) ? 'wide' : ''} ${full.has(w) ? 'auto' : ''} acc-${ACC[w]}`}><Widget id={w} {...props} rows={rows} cats={cats} cash={cash} /></div>
        })}
      </section>
      <footer className="foot">{strings(lang).foot}</footer>
      {custom && <Customize lang={lang} layout={layout} setLayout={setLayout} onClose={() => setCustom(false)} go={go} />}
    </>
  )
}

function HeadTile({ lang, label, value, change, spark, onClick, acc, negative, of }: { lang: Lang; label: string; value: number; change: number | null; spark?: number[]; onClick: () => void; acc: string; negative?: boolean; of?: string }) {
  const u = ux(lang)
  const base = value - (change ?? 0)
  const pctCh = change !== null && base !== 0 ? (change / Math.abs(base)) * 100 : null
  return (
    <button className={`kpi head-tile clickable acc-${acc}`} onClick={onClick}>
      <span className="k">{label}</span>
      <span className="v">{negative && value > 0 ? '−' : ''}{F.eur(value, lang)}</span>
      {change !== null ? (
        <span className={`s ${dayClass(change)}`}>{change > 0 ? '+' : change < 0 ? '−' : ''}{F.eur(Math.abs(change), lang)}{pctCh !== null && ` (${signed(pctCh, lang, 1)}${of ? ` ${of}` : ''})`}</span>
      ) : <span className="s dimmed" title={u.changeNone}>–</span>}
      {spark && spark.length >= 2 && <Spark values={spark} h={40} />}
    </button>
  )
}

const SAMPLE_UP = [100, 96, 92, 88, 85, 83, 81, 84, 90, 97, 104] as const

type WProps = DashCtx & { id: WidgetId; rows: ReturnType<typeof portfolioRows>; cats: ReturnType<typeof assetCategories>; cash: number }

function Widget(p: WProps) {
  const { id, lang, profile, o, go, radar, mode } = p
  const a = app(lang)
  const u = ux(lang)
  const t = strings(lang)
  switch (id) {
    case 'setup':
      return <SetupCard lang={lang} steps={setupSteps(p)} />
    case 'radar':
      return (
        <section className="card">
          <div className="card-head"><h2>{u.widgets.radar}</h2><button className="link" onClick={() => go('radar')}>{a.radarAll}</button></div>
          {radar.length > 0 ? (
            <ul className="radar-list">{radar.slice(0, 3).map((r) => <RadarRow key={r.id} item={r} lang={lang} />)}</ul>
          ) : (
            <>
              <h3 className="pitch">{u.radarPitch}</h3>
              <ul className="checks">{u.radarPoints.map((x) => <li key={x}>{x}</li>)}</ul>
              <button onClick={() => go('radar')}>{u.radarCreate}</button>
            </>
          )}
        </section>
      )
    case 'ask':
      return <AskCard {...p} />
    case 'assets':
      return (
        <section className="card">
          <h2>{u.widgets.assets}</h2>
          {p.cats.length === 0 ? <Veiled lang={lang} total={[a.allAssets, 269000]} rows={u.blur.sampleAssets} title={u.noAssets} lead={u.blur.assetsLead} cta={u.addAsset} onClick={() => p.openAdd({ side: 'asset' })} /> : (
            <>
              <div className="lrow strong"><span>{a.allAssets}</span><b>{F.eur(o.assetsEur, lang)}</b></div>
              <ul className="bars">{p.cats.map((c) => <BarRow key={c.key} lang={lang} label={u.categories[c.key]} value={c.valueEur} pct={c.pct} onClick={() => p.openPortfolio(2)} />)}</ul>
              <button className="link" onClick={() => p.openPortfolio(2)}>{u.viewAllAssets} →</button>
            </>
          )}
        </section>
      )
    case 'debts': {
      const d = debtCategories(profile)
      return (
        <section className="card">
          <h2>{u.widgets.debts}</h2>
          {d.length === 0 ? <Veiled lang={lang} neg total={[a.allLiabilities, 53500]} rows={u.blur.sampleDebts} title={u.noDebts} lead={u.blur.debtsLead} cta={u.addLiability} onClick={() => p.openAdd({ side: 'liability' })} /> : (
            <>
              <div className="lrow strong"><span>{a.allLiabilities}</span><b className="down">−{F.eur(o.liabilitiesEur, lang)}</b></div>
              <ul className="bars">{d.map((c) => <BarRow key={c.key} lang={lang} label={u.debtTypes[c.key][0]} value={-c.valueEur} pct={c.pct} onClick={() => p.openPortfolio(3)} />)}</ul>
              <button className="link" onClick={() => p.openPortfolio(3)}>{u.viewAllDebts} →</button>
            </>
          )}
        </section>
      )
    }
    case 'tax':
      return FLAGS.tax ? <TaxImpact {...p} /> : null
    case 'movers': {
      const priced = p.rows.filter((r) => r.changePct !== undefined)
      const top = priced.filter((r) => r.changePct! > 0).sort((x, y) => y.changePct! - x.changePct!).slice(0, 3)
      const bottom = priced.filter((r) => r.changePct! < 0).sort((x, y) => x.changePct! - y.changePct!).slice(0, 3)
      return (
        <section className="card">
          <h2>{u.widgets.movers}</h2>
          {priced.length === 0 ? <EmptyW title={a.moversEmpty} lead={u.noMovers} cta={u.addAsset} onClick={() => p.openAdd({ side: 'asset', type: 'public' })} /> : (
            <div className="movers2">
              {([[u.topMovers, top], [u.bottomMovers, bottom]] as const).map(([h, list]) => (
                <div key={h}>
                  <span className="k">{h}</span>
                  {list.length === 0 ? <p className="muted small">–</p> : (
                    <ul className="items">{list.map((r) => (
                      <li key={r.key} className="mover"><span>{r.symbol}<small className="basis">{r.name}</small></span><em className={dayClass(r.changePct)}>{signed(r.changePct!, lang)}</em><b className={dayClass(r.changePct)}>{F.eur(dayMoveEur(r), lang)}</b></li>
                    ))}</ul>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="muted small">{a.pricesAsOf(F.date(BOOK.prices.instruments[0]?.date ?? BOOK.fx.date, lang))}</p>
        </section>
      )
    }
    case 'market':
      return <MarketCard lang={lang} price={p.price} priceSrc={p.priceSrc} />
    case 'news':
      return <NewsCard lang={lang} />
    case 'recent':
      return <RecentCard {...p} />
    case 'upcoming':
      return <Upcoming {...p} />
    case 'runway':
      return <Runway {...p} />
    case 'spending':
      return <Spending {...p} />
    case 'watchlist':
      return <Watchlist {...p} />
    case 'history':
      return <HistoryCard lang={lang} profile={profile} mode={mode} />
    case 'bitcoin':
      if (o.bitcoin.btc <= 0) return null
      return (
        <section className="card">
          <h2>{u.widgets.bitcoin}</h2>
          <dl className="facts">
            <Fact k={t.held} v={F.btc(o.bitcoin.btc, lang)} />
            <Fact k={t.value} v={F.eur(o.bitcoin.valueEur, lang)} />
            <Fact k={t.invested} v={F.eur(o.bitcoin.netInvestedEur, lang)} />
            <Fact k={t.avg} v={o.bitcoin.avgBuyPrice ? F.eur(o.bitcoin.avgBuyPrice, lang) : '–'} />
            <Fact k={t.fees} v={`${F.eur(o.bitcoin.feesEur, lang, 2)} · ${F.pct(o.bitcoin.feePct, lang, 2)} ${t.feePct}`} />
          </dl>
        </section>
      )
  }
}

function EmptyW({ title, lead, cta, onClick }: { title: string; lead: string; cta: string; onClick: () => void }) {
  return (
    <div className="empty-w">
      <h3>{title}</h3>
      <p className="muted small">{lead}</p>
      <button className="ghost" onClick={onClick}>{cta}</button>
    </div>
  )
}

function BarRow({ lang, label, value, pct, onClick }: { lang: Lang; label: string; value: number; pct: number; onClick: () => void }) {
  return (
    <li>
      <button className="bar-row" onClick={onClick}>
        <span>{label}</span>
        <b>{value < 0 ? '−' : ''}{F.eur(Math.abs(value), lang)}</b>
        <em>{F.pct(pct, lang)}</em>
        <i role="progressbar" aria-label={`${label} ${F.pct(pct, lang)}`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><s style={{ width: `${pct}%` }} /></i>
      </button>
    </li>
  )
}

/** A sample breakdown behind a blur, with the call to action on top (as in CFO Silvia). */
function Veiled({ lang, total, rows, title, lead, cta, onClick, neg }: { lang: Lang; total: [string, number]; rows: [string, number, number][]; title: string; lead: string; cta: string; onClick: () => void; neg?: boolean }) {
  return (
    <div className="veil-box">
      <div className="veil" aria-hidden="true">
        <div className="lrow strong"><span>{total[0]}</span><b>{neg ? '−' : ''}{F.eur(total[1], lang)}</b></div>
        <ul className="bars">{rows.map(([label, v, pct]) => (
          <li key={label}><div className="bar-row"><span>{label}</span><b>{neg ? '−' : ''}{F.eur(v, lang)}</b><em>{F.pct(pct, lang)}</em><i><s style={{ width: `${pct}%` }} /></i></div></li>
        ))}</ul>
      </div>
      <button className="veil-hit" onClick={onClick} aria-label={cta} />
      <div className="veil-cta">
        <h3>{title}</h3>
        <p>{lead}</p>
        <button onClick={onClick}>{cta}</button>
      </div>
    </div>
  )
}

interface Step { label: string; done: boolean; act: () => void }
function setupSteps(p: DashCtx): Step[] {
  const { profile, go } = p
  const l = ux(p.lang).setup2.steps
  const flags = setupDone(profile, p.setup)
  const done = SETUP_STEPS.map((s) => flags[s])
  const act = [() => p.openAdd({ side: 'asset', type: 'bank' }), () => go('ask'), () => go('radar'), () => go('goals'), () => go('vault'), () => go('research'), () => go('data'), p.openSupport]
  // The Analyses step (index 5) goes away with its page.
  return l.map((label, i) => ({ label, done: done[i], act: act[i] })).filter((_, i) => i !== 5 || FLAGS.research)
}

function SetupCard({ lang, steps }: { lang: Lang; steps: Step[] }) {
  const a = app(lang)
  const pct = Math.round((steps.filter((x) => x.done).length / steps.length) * 100)
  return (
    <section className="card setup setup2">
      <div className="setup-head">
        <div>
          <h2>{a.setupTitle(pct)}</h2>
          <p className="muted small">{ux(lang).setup2.lead}</p>
        </div>
        <div className="ring" style={{ ['--p' as string]: pct }}><span>{pct} %</span></div>
      </div>
      <ul>
        {steps.map((x) => (
          <li key={x.label} className={x.done ? 'done' : ''}>
            <span className="tick" aria-hidden="true">{x.done ? '✓' : '+'}</span>
            {x.done ? <span>{x.label}</span> : <button className="link plain" onClick={x.act}>{x.label}</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function AskCard({ lang, onAsk, go }: WProps) {
  const u = ux(lang)
  const a = app(lang)
  const [q, setQ] = useState('')
  const [rule, setRule] = useState(false)
  const send = () => { if (q.trim()) onAsk(q.trim(), rule ? 'radar' : 'chat') }
  return (
    <div className="ask-stack">
      <section className="card ask-card">
        <div className="card-head"><h2>{u.widgets.ask}</h2><button className="sq" onClick={() => go('ask')} aria-label={u.askBox.open}>↗</button></div>
        <form className="ask-box" onSubmit={(e) => { e.preventDefault(); send() }}>
          <textarea value={q} rows={3} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder={rule ? a.radarPh : a.askPlaceholder} aria-label={a.askTitle} />
          <div className="ask-bar">
            <button type="button" className={`mode ${rule ? 'on' : ''}`} onClick={() => setRule((x) => !x)} aria-pressed={rule} title={u.askBox.asRule}><span aria-hidden="true">+</span> {rule ? u.askBox.asRule : u.askBox.asChat}</button>
            <button type="submit" className="sq send" aria-label={a.askSend}>↑</button>
          </div>
        </form>
      </section>
      <section className="card ask-like">
        <p className="muted small">{u.askBox.like}</p>
        <div className="like-grid">{SUGGESTED[lang].slice(0, 4).map((x) => <button key={x} onClick={() => onAsk(x)}>{x}</button>)}</div>
      </section>
    </div>
  )
}

function TaxImpact({ lang, o, profile, price, go }: WProps) {
  const u = ux(lang)
  const [why, setWhy] = useState(false)
  // Same calculation as the Taxes page: gain only where the purchase cost is known.
  const est = useMemo(() => unrealized(profile, price, BOOK, o), [profile, price, o])
  const year = new Date().getFullYear()
  const sold = useMemo(() => skTaxYears(profile.txs).find((y) => y.year === year), [profile.txs, year])
  const soldTax = sold && sold.incomeTaxEur !== null ? sold.incomeTaxEur + (sold.healthEur ?? 0) : null
  return (
    <section className="card">
      <div className="card-head"><h2>{u.widgets.tax}</h2><button className="link" onClick={() => setWhy((x) => !x)} aria-expanded={why}>{u.taxExplain}</button></div>
      <div className="cf-tiles two">
        {soldTax !== null && <div><span className="k">{u.taxRealized(year)}</span><b>{F.eur(soldTax, lang, 2)}</b></div>}
        <div><span className="k">{u.taxEst}</span><b>{F.eur(est.taxEur, lang, 2)}</b></div>
        {soldTax === null && <div><span className="k">{u.taxAdjusted}</span><b>{F.eur(est.adjustedNetWorthEur, lang)}</b></div>}
      </div>
      {soldTax !== null && sold && <p className="muted small">{u.taxRealizedNote(year, F.eur(sold.baseEur, lang, 2))}</p>}
      <p className="muted small">{est.btcGainEur > 0 ? u.taxBasis(F.eur(est.btcGainEur, lang)) : u.taxNone}</p>
      <p className="muted small">{u.taxCheck}</p>
      {why && <p className="muted small why">{u.taxWhy}</p>}
      <button className="link" onClick={() => go('tax')}>{u.taxp.byAsset} →</button>
    </section>
  )
}

function ago(iso: string | undefined, lang: Lang): string {
  if (!iso) return ''
  const h = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3_600_000))
  if (h < 1) return lang === 'sk' ? 'práve teraz' : 'just now'
  if (h < 24) return lang === 'sk' ? `pred ${h} h` : `${h} h ago`
  const d = Math.round(h / 24)
  return lang === 'sk' ? `pred ${d} d` : `${d} d ago`
}

function MarketCard({ lang, price, priceSrc }: { lang: Lang; price: number; priceSrc: PriceSrc }) {
  const u = ux(lang)
  const btc = useBtc90()
  const pulse = usePulse()
  const list = MARKET.filter((id) => id !== 'BTC').map((id) => BOOK.prices.instruments.find((i) => i.id === id)).filter((x): x is NonNullable<typeof x> => !!x).slice(0, 3)
  const spans: [string, number][] = [['1D', 2], ['30D', 31], ['90D', 91]]
  const moved = lang === 'sk' ? pulse?.what_moved_sk ?? pulse?.what_moved : pulse?.what_moved
  return (
    <section className="card">
      <h2>{u.widgets.market}</h2>
      <div className="lrow"><span className="k">BTC / EUR · {priceLabel(priceSrc, lang)}</span><b>{F.eur(price, lang)}</b></div>
      {btc && (
        <>
          <div className="mk-tiles">
            {spans.map(([label, n]) => {
              const cut = btc.slice(-Math.min(n, btc.length))
              const chg = (cut[cut.length - 1] / cut[0] - 1) * 100
              return (
                <div key={label}>
                  <span className="k">{label}</span><em className={dayClass(chg)}>{chg >= 0 ? '↑' : '↓'} {F.pct(Math.abs(chg), lang, 2)}</em>
                  <Spark values={cut.length > 2 ? cut : btc.slice(-8)} h={34} fill={false} color={chg >= 0 ? 'var(--green)' : 'var(--red)'} />
                </div>
              )
            })}
          </div>
        </>
      )}
      {moved && <p className="mk-text">{moved}</p>}
      <ul className="items market">{list.map((i) => (
        <li key={i.id}><span><b>{i.id === 'SXR8' ? 'S&P 500' : i.id === 'EQQQ' ? 'Nasdaq-100' : i.id}</b><small className="basis">{i.name}</small></span><em>{F.money(i.price, i.currency, lang)}</em><b className={dayClass(i.changePct)}>{i.changePct === undefined ? '–' : signed(i.changePct, lang)}</b></li>
      ))}</ul>
      <p className="muted small">{u.marketUpdated(F.date(list[0]?.date ?? BOOK.fx.date, lang))}{pulse ? ` · Virtuse Brief Pulse ${ago(pulse.updated, lang)}` : ''}</p>
    </section>
  )
}

function NewsCard({ lang }: { lang: Lang }) {
  const u = ux(lang)
  const pulse = usePulse()
  const issues = useIssues(lang)
  const latest = issues?.[0]
  return (
    <section className="card">
      <div className="card-head"><h2>{u.widgets.news}</h2><a className="link-a" href={newsUrl(lang, '#pulse')} target="_blank" rel="noopener">{u.newsAll}</a></div>
      <p className="muted small">{u.newsSub}</p>
      {pulse === undefined ? <p className="muted small" role="status">{u.newsLoading}</p> : pulse ? (
        <ul className="news">{pulse.items.slice(0, 3).map((i) => (
          <li key={i.url}><a href={i.url} target="_blank" rel="noopener noreferrer"><span>{lang === 'sk' ? i.title_sk ?? i.title : i.title}</span><small>{lang === 'sk' && !i.title_sk ? `${u.enTag} · ` : ''}{i.source}{i.tag ? ` · ${i.tag}` : ''}{i.published ? ` · ${ago(i.published, lang)}` : ''}</small></a></li>
        ))}</ul>
      ) : issues && issues.length > 0 ? (
        <ul className="news">{issues.slice(0, 4).map((i) => (
          <li key={i.slug}><a href={issueUrl(i, lang)} target="_blank" rel="noopener"><span>{i.title}</span><small>Virtuse Brief · {F.date(i.date, lang)}</small></a></li>
        ))}</ul>
      ) : <p className="muted small">{u.newsNone}</p>}
      {pulse && latest && <a className="brief-line" href={issueUrl(latest, lang)} target="_blank" rel="noopener"><span className="k">{u.briefLatest(F.date(latest.date, lang), latest.read_min ?? 3)}</span><b>{latest.title}</b></a>}
    </section>
  )
}

function RecentCard({ lang, profile, go, openAdd }: WProps) {
  const u = ux(lang)
  const a = app(lang)
  const list = [
    ...(profile.banks ?? []).flatMap((b) => b.txs.map((x) => ({ date: x.date, label: x.description, amt: x.amountEur, cat: a.cats[x.category] }))),
    ...profile.txs.map((x) => ({ date: x.time.slice(0, 10), label: `Bitcoin · ${a.txKinds[x.kind] ?? x.kind}`, amt: x.kind === 'buy' ? -x.eur : x.kind === 'sell' ? x.eur : 0, cat: 'Kraken' })),
  ].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 6)
  return (
    <section className="card">
      <div className="card-head"><h2>{u.widgets.recent}</h2><button className="link" onClick={() => go('transactions')}>{u.viewAllTx} →</button></div>
      {list.length === 0 ? <EmptyW title={u.widgets.recent} lead={u.recentNone} cta={u.connect} onClick={() => openAdd({ side: 'asset', type: 'bank' })} /> : (
        <ul className="items tx">{list.map((x, i) => (
          <li key={i}><span className="d">{F.date(x.date, lang)}</span><span>{x.label}<small className="basis">{x.cat}</small></span><b className={x.amt > 0 ? 'up' : ''}>{x.amt ? F.eur(x.amt, lang, 2) : '–'}</b></li>
        ))}</ul>
      )}
    </section>
  )
}

function Upcoming({ lang, profile }: WProps) {
  const u = ux(lang)
  const today = new Date().toISOString().slice(0, 10)
  const items: { date: string; label: string }[] = []
  for (const y of skTaxYears(profile.txs)) if (y.dueDate >= today && y.sales.length) items.push({ date: y.dueDate, label: u.up_tax(y.year) })
  for (const b of profile.banks ?? []) if (b.link?.validUntil && b.link.validUntil.slice(0, 10) >= today) items.push({ date: b.link.validUntil.slice(0, 10), label: u.up_bank(b.link.bank) })
  for (const l of profile.liabilities) if (l.detail?.endDate && l.detail.endDate >= today) items.push({ date: l.detail.endDate, label: u.up_loan(l.name) })
  for (const l of profile.liabilities) if (l.detail?.due && l.detail.due >= today) items.push({ date: l.detail.due, label: l.name })
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7))
  items.push({ date: d.toISOString().slice(0, 10), label: u.up_brief })
  items.sort((x, y) => x.date.localeCompare(y.date))
  return (
    <section className="card">
      <h2>{u.widgets.upcoming}</h2>
      {items.length === 0 ? <p className="muted small">{u.upcomingNone}</p> : (
        <ul className="items tx">{items.slice(0, 5).map((x, i) => <li key={i}><span className="d">{F.date(x.date, lang)}</span><span>{x.label}</span><b /></li>)}</ul>
      )}
    </section>
  )
}

function Runway({ lang, profile, cash, openAdd }: WProps) {
  const u = ux(lang)
  const month = new Date().toISOString().slice(0, 7)
  const full = cashFlow(profile.banks ?? []).filter((f) => f.month < month).slice(-3)
  const burn = full.length ? full.reduce((s, f) => s + f.spendingEur, 0) / full.length : 0
  return (
    <section className="card">
      <h2>{u.widgets.runway}</h2>
      {!burn ? <EmptyW title={u.widgets.runway} lead={u.runwayNone} cta={u.connect} onClick={() => openAdd({ side: 'asset', type: 'bank' })} /> : (
        <>
          <p className="big-num">{F.months(Math.floor((cash / burn) * 10) / 10, lang)}</p>
          <div className="cf-tiles two">
            <div><span className="k">{u.runwayBurn}</span><b>{F.eur(burn, lang)}</b></div>
            <div><span className="k">{u.runwayCash}</span><b>{F.eur(cash, lang)}</b></div>
          </div>
          <p className="muted small">{u.runwayNote(full.length)}</p>
        </>
      )}
    </section>
  )
}

function Spending({ lang, profile }: WProps) {
  const u = ux(lang)
  const a = app(lang)
  const [dir, setDir] = useState<'out' | 'in'>('out')
  const month = new Date().toISOString().slice(0, 7)
  const txs = (profile.banks ?? []).flatMap((b) => b.txs)
  const months = [...new Set(txs.map((x) => x.date.slice(0, 7)))].sort()
  const m = months.filter((x) => x < month).pop() ?? months[months.length - 1]
  const sums = new Map<Category, number>()
  for (const x of txs) {
    if (!m || x.date.slice(0, 7) !== m || x.category === 'transfers' || x.category === 'investing') continue
    if (dir === 'out' ? x.amountEur < 0 : x.amountEur > 0) sums.set(x.category, (sums.get(x.category) ?? 0) + Math.abs(x.amountEur))
  }
  const list = [...sums.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6)
  const max = Math.max(1, ...list.map((x) => x[1]))
  return (
    <section className="card">
      <div className="card-head">
        <h2>{u.widgets.spending}</h2>
        <div className="seg small-seg" role="radiogroup">
          <button role="radio" aria-checked={dir === 'out'} className={dir === 'out' ? 'on' : ''} onClick={() => setDir('out')}>{u.outgoing}</button>
          <button role="radio" aria-checked={dir === 'in'} className={dir === 'in' ? 'on' : ''} onClick={() => setDir('in')}>{u.incoming}</button>
        </div>
      </div>
      {list.length === 0 ? <p className="muted small">{u.spendNone}</p> : (
        <>
          <ul className="cf-bars">{list.map(([c, v]) => <li key={c}><span>{a.cats[c]}</span><i><em style={{ width: `${(v / max) * 100}%` }} /></i><b>{F.eur(v, lang)}</b></li>)}</ul>
          <p className="muted small">{m}</p>
        </>
      )}
    </section>
  )
}

function Watchlist({ lang, profile, setProfile }: WProps) {
  const u = ux(lang)
  const [q, setQ] = useState('')
  const ids = profile.watchlist ?? []
  const all = BOOK.prices.instruments
  const set = (fn: (w: string[]) => string[]) => setProfile((p) => ({ ...p, watchlist: fn(p.watchlist ?? []) }))
  const norm = q.trim().toLowerCase()
  const found = norm ? all.filter((i) => !ids.includes(i.id) && (i.id.toLowerCase().includes(norm) || i.name.toLowerCase().includes(norm) || i.aliases.some((x) => x.toLowerCase().includes(norm)) || (i.isin ?? '').toLowerCase().includes(norm))).slice(0, 6) : all.filter((i) => !ids.includes(i.id)).slice(0, 6)
  const eurPrice = (i: (typeof all)[number]) => toEur(i.price, i.currency, BOOK)
  return (
    <section className="card">
      <h2>{u.widgets.watchlist}</h2>
      {ids.length === 0 && <><h3 className="pitch">{u.watchStart}</h3><p className="muted small">{u.watchLead}</p></>}
      {ids.length > 0 && (
        <ul className="items market">{ids.map((id) => all.find((i) => i.id === id)).filter((x): x is NonNullable<typeof x> => !!x).map((i) => (
          <li key={i.id}>
            <span><b>{i.id}</b><small className="basis">{i.name}</small></span>
            <em>{F.money(i.price, i.currency, lang)}{i.currency !== 'EUR' && eurPrice(i) !== null ? <small className="basis">{F.eur(eurPrice(i)!, lang, 2)}</small> : null}</em>
            <b className={dayClass(i.changePct)}>{i.changePct === undefined ? '–' : signed(i.changePct, lang)}<button className="link x-sm" aria-label={u.watchRemove(i.id)} onClick={() => set((w) => w.filter((x) => x !== i.id))}>×</button></b>
          </li>
        ))}</ul>
      )}
      <input className="watch-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={u.watchSearch} aria-label={u.watchSearch} />
      {!norm && FLAGS.watchlist && <span className="k">{u.watchPopular}</span>}
      <div className="chips">{(norm || FLAGS.watchlist ? found : []).map((i) => <button key={i.id} className="chip" aria-label={u.watchAdd(i.id)} onClick={() => { set((w) => [...w, i.id]); setQ('') }}>+ {i.id} <small>{i.name}</small></button>)}</div>
    </section>
  )
}

function Customize({ lang, layout, setLayout, onClose }: { lang: Lang; layout: Layout; setLayout: (l: Layout) => void; onClose: () => void; go: unknown }) {
  const u = ux(lang)
  useEscape(onClose)
  const move = (i: number, d: number) => {
    const order = [...layout.order]
    const j = i + d
    if (j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j], order[i]]
    setLayout({ ...layout, order })
  }
  return (
    <div className="modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={u.customizeTitle}>
        <div className="modal-head"><h2>{u.customizeTitle}</h2><button className="icon x" onClick={onClose} aria-label={u.done}>×</button></div>
        <p className="muted small">{u.customizeLead}</p>
        <ul className="cust">
          {layout.order.map((w, i) => (
            <li key={w}>
              <label><input type="checkbox" checked={!layout.hidden.includes(w)} onChange={(e) => setLayout({ ...layout, hidden: e.target.checked ? layout.hidden.filter((x) => x !== w) : [...layout.hidden, w] })} /> {u.widgets[w]}</label>
              <span>
                <button className="link" aria-label={`${u.up}: ${u.widgets[w]}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button className="link" aria-label={`${u.down}: ${u.widgets[w]}`} disabled={i === layout.order.length - 1} onClick={() => move(i, 1)}>↓</button>
              </span>
            </li>
          ))}
        </ul>
        <div className="modal-foot"><button className="ghost" onClick={() => setLayout({ order: ALL, hidden: [] })}>{u.reset}</button><span className="grow" /><button onClick={onClose}>{u.done}</button></div>
      </div>
    </div>
  )
}
