// Radar rules proposed from the user's own numbers (the "Top" tab in CFO Silvia,
// here without other people's data): thresholds are derived from today's
// positions, net worth, cash and spending. Every text is one parseRule understands.

import { cashFlow } from './bank'
import type { Lang } from './format'
import type { PortfolioRow } from './holdings'
import type { Profile } from './model'

export type IdeaGroup = 'portfolio' | 'cash' | 'bitcoin'
export interface RadarIdea { group: IdeaGroup; key: string; symbol?: string; value: number; text: string }

const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step)
const step = (n: number) => (n >= 100000 ? 5000 : n >= 10000 ? 1000 : n >= 1000 ? 100 : 50)
const num = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const numEn = (n: number) => `€${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

export interface IdeaInput { rows: PortfolioRow[]; netWorthEur: number; cashEur: number; btcFeePct: number }

export function radarIdeas(profile: Profile, x: IdeaInput, lang: Lang): RadarIdea[] {
  const sk = lang === 'sk'
  const out: RadarIdea[] = []
  const top = [...x.rows].sort((a, b) => b.valueEur - a.valueEur)
  for (const r of top.slice(0, 3)) {
    const v = r.symbol === 'BTC' ? 5 : 3
    out.push({ group: r.symbol === 'BTC' ? 'bitcoin' : 'portfolio', key: `move:${r.symbol}`, symbol: r.symbol, value: v, text: sk ? `Dajte vedieť, keď sa ${r.symbol} pohne o viac ako ${v} % za deň` : `Tell me when ${r.symbol} moves more than ${v}% in a day` })
  }
  const big = top[0]
  if (big && big.sharePct >= 20 && big.sharePct < 95) {
    const v = Math.min(95, Math.ceil((big.sharePct + 1) / 5) * 5)
    out.push({ group: big.symbol === 'BTC' ? 'bitcoin' : 'portfolio', key: `share:${big.symbol}`, symbol: big.symbol, value: v, text: sk ? `Dajte vedieť, keď ${big.symbol} tvorí viac ako ${v} % majetku` : `Tell me when ${big.symbol} is more than ${v}% of my assets` })
  }
  if (x.netWorthEur > 1000) {
    const v = roundTo(x.netWorthEur * 0.9, step(x.netWorthEur))
    out.push({ group: 'portfolio', key: 'networth', value: v, text: sk ? `Dajte vedieť, keď čistý majetok klesne pod ${num(v)} €` : `Tell me when my net worth drops below ${numEn(v)}` })
  }
  // Spending per month: the average of the last three months with bank data.
  const months = cashFlow(profile.banks ?? []).slice(-3)
  const spend = months.length ? months.reduce((s, m) => s + m.spendingEur, 0) / months.length : 0
  if (x.cashEur > 500) {
    const v = spend > 0 ? roundTo(Math.min(spend * 3, x.cashEur * 0.8), step(x.cashEur)) : roundTo(x.cashEur * 0.5, step(x.cashEur))
    out.push({ group: 'cash', key: 'cash', value: v, text: sk ? `Dajte vedieť, keď hotovosť klesne pod ${num(v)} €` : `Tell me when cash drops below ${numEn(v)}` })
  }
  if (spend > 200) {
    const v = roundTo(spend / 4, 50)
    out.push({ group: 'cash', key: 'expense', value: v, text: sk ? `Dajte vedieť pri výdavku nad ${num(v)} €` : `Tell me about any expense above ${numEn(v)}` })
  }
  if (x.btcFeePct > 0) {
    const v = Math.ceil(x.btcFeePct + 0.25)
    out.push({ group: 'bitcoin', key: 'fee', value: v, text: sk ? `Dajte vedieť, keď poplatky za Bitcoin prekročia ${v} %` : `Tell me when Bitcoin fees exceed ${v}%` })
  }
  return out
}
