// Phone overview (installed app and narrow screens): one large net-worth figure with its change,
// a full-width line of net worth, period chips, three small totals and the assets by group.
// Same numbers as the desktop tiles; only the layout differs. The CSS shows it up to 860 px wide
// and hides the four tiles there. Facts from the user's own numbers only.

import * as F from '../core/format'
import type { Lang } from '../core/format'
import type { AssetCategory, CategorySlice } from '../core/manual'
import { basePoint, periodStart, type Period, type Point } from '../core/periods'
import { signed } from './pages'
import { ux } from './strings-ux'

const T = {
  sk: {
    net: 'Čistý majetok',
    assets: 'Majetok',
    cash: 'Hotovosť',
    debts: 'Záväzky',
    all: (n: number) => `Všetkých ${n} →`,
    chart: 'Graf čistého majetku',
    period: 'Obdobie',
    today: 'dnes',
    chips: [['1d', '1D'], ['7d', '1T'], ['30d', '1M'], ['6m', '6M'], ['1y', '1R'], ['all', 'Všetko']] as [Period, string][],
    word: { '1d': 'za 1 deň', '7d': 'za 7 dní', '30d': 'za 30 dní', '90d': 'za 90 dní', '6m': 'za 6 mesiacov', ytd: 'od začiatku roka', '1y': 'za rok', all: 'od začiatku údajov' } as Record<Period, string>,
    items: (n: number) => (n === 1 ? '1 položka' : n >= 2 && n <= 4 ? `${n} položky` : `${n} položiek`),
    ofAssets: (p: string) => `${p} majetku`,
  },
  en: {
    net: 'Net worth',
    assets: 'Assets',
    cash: 'Cash',
    debts: 'Liabilities',
    all: (n: number) => `All ${n} →`,
    chart: 'Net worth chart',
    period: 'Period',
    today: 'today',
    chips: [['1d', '1D'], ['7d', '1W'], ['30d', '1M'], ['6m', '6M'], ['1y', '1Y'], ['all', 'All']] as [Period, string][],
    word: { '1d': 'in 1 day', '7d': 'in 7 days', '30d': 'in 30 days', '90d': 'in 90 days', '6m': 'in 6 months', ytd: 'this year', '1y': 'in a year', all: 'since the first data' } as Record<Period, string>,
    items: (n: number) => (n === 1 ? '1 item' : `${n} items`),
    ofAssets: (p: string) => `${p} of assets`,
  },
}

const COLOR: Record<AssetCategory, string> = {
  real_estate: '#5faede', cash: '#2dd4bf', pension: '#a78bfa', public: '#f2c94c', bitcoin: '#f7931a',
  private: '#f472b6', metals: '#e5c07b', vehicle: '#94a3b8', collectibles: '#fb923c', business: '#818cf8', other: '#8b949e',
}
const ICON: Record<AssetCategory, string> = {
  real_estate: 'M3 11l9-7 9 7v9H3zM9 20v-6h6v6',
  cash: 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  pension: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
  public: 'M4 19h16M6 16l4-5 3 3 5-7',
  bitcoin: 'M9 5v14M9 7h5a3 3 0 0 1 0 6H9h6a3 3 0 0 1 0 6H9M11 3v2M11 19v2',
  private: 'M4 20V9l8-5 8 5v11zM9 20v-6h6v6',
  metals: 'M4 18h16l-3-7H7zM8 11l2-5h4l2 5',
  vehicle: 'M4 16V11l2-5h12l2 5v5zM7 16v2M17 16v2M4 11h16',
  collectibles: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.2-5.4 3.2 1.3-6L3.3 9.2l6.1-.6z',
  business: 'M4 20V7h16v13zM9 7V4h6v3M4 12h16',
  other: 'M5 12h.01M12 12h.01M19 12h.01',
}
const DEBT_ICON = 'M4 7h16v10H4zM4 11h16M8 15h3'

/** Points the chart draws: inside the period (with the point it compares with), ending at today's total.
 *  Too few points for a short period (month-end data) = the whole series, and the axis names its first date. */
export function chartPoints(series: Point[], now: number, period: Period, today: string): Point[] {
  const past = series.filter((p) => p.date < today)
  const start = period === '1d' ? periodStart('30d', today) : period === 'all' ? '' : periodStart(period, today)
  const base = period === 'all' ? null : basePoint(past, period === '1d' ? '30d' : period, today)
  let pts = past.filter((p) => p.date >= start)
  if (base && !pts.includes(base)) pts = [base, ...pts]
  pts = [...pts, { date: today, value: now }]
  return pts.length >= 2 ? pts : [...past, { date: today, value: now }]
}

function Line({ pts, label }: { pts: Point[]; label: string }) {
  if (pts.length < 2) return null
  const W = 350, H = 170, vals = pts.map((p) => p.value)
  const lo0 = Math.min(...vals), hi0 = Math.max(...vals)
  // at least 4 % of the value top to bottom, so a change of a few euros does not look like a crash
  const min = Math.max(Math.abs(hi0) * 0.04, 1), extra = Math.max(0, min - (hi0 - lo0)) / 2
  const lo = lo0 - extra, hi = hi0 + extra, pad = (hi - lo) * 0.12
  const x = (i: number) => (i / (pts.length - 1)) * (W - 8) + 4
  const y = (v: number) => H - 10 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 20)
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ')
  const lx = x(pts.length - 1), ly = y(vals[vals.length - 1])
  return (
    <svg className="mh-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs><linearGradient id="mhFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f7931a" stopOpacity=".32" /><stop offset="1" stopColor="#f7931a" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${lx.toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`} fill="url(#mhFill)" />
      <path d={d} fill="none" stroke="#f7931a" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="4" fill="#f7931a" />
    </svg>
  )
}

export function MobileHero(p: {
  lang: Lang
  net: number; assets: number; cash: number; debts: number
  change: number | null
  series: Point[]; today: string
  period: Period; setPeriod: (x: Period) => void
  cats: CategorySlice<AssetCategory>[]
  debtRows: { key: string; label: string; valueEur: number }[]
  openPortfolio: (tab: number) => void
}) {
  const t = T[p.lang], u = ux(p.lang)
  const base = p.net - (p.change ?? 0)
  const pct = p.change !== null && base !== 0 ? (p.change / Math.abs(base)) * 100 : null
  const pts = chartPoints(p.series, p.net, p.period, p.today)
  const count = p.cats.reduce((s, c) => s + c.count, 0)
  return (
    <section className="m-hero" aria-label={t.net}>
      <p className="mh-k">{t.net}</p>
      <p className="mh-v">{p.net < 0 ? '−' : ''}{F.eur(Math.abs(p.net), p.lang)}</p>
      {p.change !== null ? (
        <p className={`mh-s ${p.change > 0 ? 'up' : p.change < 0 ? 'down' : ''}`}>
          {p.change > 0 ? '+' : p.change < 0 ? '−' : ''}{F.eur(Math.abs(p.change), p.lang)}{pct !== null && ` (${signed(pct, p.lang, 1)})`} <span>{t.word[p.period]}</span>
        </p>
      ) : <p className="mh-s dimmed" title={u.changeNone}>– <span>{t.word[p.period]}</span></p>}
      {pts.length >= 2 && (
        <>
          <Line pts={pts} label={t.chart} />
          <div className="mh-axis"><span>{F.date(pts[0].date, p.lang)}</span><span>{t.today}</span></div>
        </>
      )}
      <div className="mh-chips" role="group" aria-label={t.period}>
        {t.chips.map(([v, l]) => <button key={v} className={v === p.period ? 'on' : ''} aria-pressed={v === p.period} onClick={() => p.setPeriod(v)}>{l}</button>)}
      </div>
      <div className="mh-stats">
        <button onClick={() => p.openPortfolio(2)}><span>{t.assets}</span><b>{F.eur(p.assets, p.lang)}</b></button>
        <button onClick={() => p.openPortfolio(1)}><span>{t.cash}</span><b>{F.eur(p.cash, p.lang)}</b></button>
        <button onClick={() => p.openPortfolio(3)}><span>{t.debts}</span><b>{p.debts > 0 ? '−' : ''}{F.eur(p.debts, p.lang)}</b></button>
      </div>
      {p.cats.length > 0 && (
        <>
          <div className="mh-head"><h2>{t.assets}</h2><button className="link" onClick={() => p.openPortfolio(2)}>{t.all(count)}</button></div>
          <div className="mh-bar" aria-hidden="true">{p.cats.map((c) => <span key={c.key} style={{ width: `${c.pct}%`, background: COLOR[c.key] }} />)}</div>
          <ul className="mh-list">
            {p.cats.map((c) => (
              <li key={c.key}>
                <button onClick={() => p.openPortfolio(2)}>
                  <i style={{ color: COLOR[c.key], background: `${COLOR[c.key]}24` }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[c.key]} /></svg></i>
                  <span className="n"><b>{u.categories[c.key]}</b><small>{t.items(c.count)}</small></span>
                  <span className="r"><b>{F.eur(c.valueEur, p.lang)}</b><small>{F.pct(c.pct, p.lang)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {p.debtRows.length > 0 && (
        <>
          <div className="mh-head"><h2>{t.debts}</h2></div>
          <ul className="mh-list">
            {p.debtRows.map((d) => (
              <li key={d.key}>
                <button onClick={() => p.openPortfolio(3)}>
                  <i style={{ color: '#c9d1d9', background: 'rgba(139,148,158,0.14)' }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={DEBT_ICON} /></svg></i>
                  <span className="n"><b>{d.label}</b>{p.assets > 0 && <small>{t.ofAssets(F.pct((d.valueEur / p.assets) * 100, p.lang))}</small>}</span>
                  <span className="r"><b>−{F.eur(d.valueEur, p.lang)}</b></span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
