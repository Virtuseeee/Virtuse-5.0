// One list of everything that moved: bank transactions and Bitcoin trades from
// the exchange export, newest first, with totals for a period. Transfers and
// investing are not income or spending (same rule as cashFlow in bank.ts).

import type { Category } from './bank'
import type { Profile, TxKind } from './model'

export interface Activity {
  id: string
  /** YYYY-MM-DD */
  date: string
  source: 'bank' | 'btc'
  /** Bank account name, or the exchange. */
  account: string
  /** Bank description; empty for Bitcoin rows (the UI words them). */
  description: string
  category: Category | 'bitcoin'
  /** Money in (+) or out (−). 0 for Bitcoin moved without a EUR side. */
  amountEur: number
  btc?: number
  txKind?: TxKind
}

export function activity(profile: Profile): Activity[] {
  const out: Activity[] = []
  for (const b of profile.banks ?? []) {
    b.txs.forEach((t, i) => out.push({ id: `${b.id}:${i}`, date: t.date.slice(0, 10), source: 'bank', account: b.name, description: t.description, category: t.category, amountEur: t.amountEur }))
  }
  for (const t of profile.txs) {
    out.push({ id: `btc:${t.id}`, date: t.time.slice(0, 10), source: 'btc', account: 'Kraken', description: '', category: 'bitcoin', amountEur: t.kind === 'buy' ? -t.eur : t.kind === 'sell' ? t.eur : 0, btc: t.btc, txKind: t.kind })
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? -1 : 1))
}

export type Period = 'all' | '30d' | '90d' | 'ytd' | '12m'

/** First day (YYYY-MM-DD) a period covers, or '' for everything. */
export function periodStart(period: Period, today: string): string {
  if (period === 'all') return ''
  if (period === 'ytd') return `${today.slice(0, 4)}-01-01`
  const d = new Date(`${today}T00:00:00Z`)
  if (period === '12m') d.setUTCFullYear(d.getUTCFullYear() - 1)
  else d.setUTCDate(d.getUTCDate() - (period === '30d' ? 30 : 90))
  return d.toISOString().slice(0, 10)
}

export interface ActivityFilter { period?: Period; account?: string; category?: string; search?: string }

export function filterActivity(rows: Activity[], f: ActivityFilter, today: string): Activity[] {
  const from = periodStart(f.period ?? 'all', today)
  const q = (f.search ?? '').trim().toLowerCase()
  return rows.filter((r) => (!from || r.date >= from) && (!f.account || f.account === 'all' || r.account === f.account) && (!f.category || f.category === 'all' || r.category === f.category) && (!q || r.description.toLowerCase().includes(q) || r.account.toLowerCase().includes(q)))
}

export interface ActivitySummary {
  incomeEur: number
  spendingEur: number
  netEur: number
  /** Spending by category, largest first. */
  byCategory: { key: Category; eur: number; pct: number }[]
  /** Oldest first. */
  months: { month: string; incomeEur: number; spendingEur: number }[]
}

export function summarize(rows: Activity[]): ActivitySummary {
  let incomeEur = 0
  let spendingEur = 0
  const cats = new Map<Category, number>()
  const months = new Map<string, { month: string; incomeEur: number; spendingEur: number }>()
  for (const r of rows) {
    if (r.source !== 'bank' || r.category === 'transfers' || r.category === 'investing' || r.category === 'bitcoin') continue
    const m = months.get(r.date.slice(0, 7)) ?? { month: r.date.slice(0, 7), incomeEur: 0, spendingEur: 0 }
    if (r.amountEur > 0) { incomeEur += r.amountEur; m.incomeEur += r.amountEur } else {
      spendingEur += -r.amountEur
      m.spendingEur += -r.amountEur
      cats.set(r.category, (cats.get(r.category) ?? 0) + -r.amountEur)
    }
    months.set(m.month, m)
  }
  const byCategory = [...cats].map(([key, eur]) => ({ key, eur, pct: spendingEur ? (eur / spendingEur) * 100 : 0 })).sort((a, b) => b.eur - a.eur)
  return { incomeEur, spendingEur, netEur: incomeEur - spendingEur, byCategory, months: [...months.values()].sort((a, b) => (a.month < b.month ? -1 : 1)) }
}
