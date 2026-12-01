// Goals the user sets, measured against their own numbers. No advice on how
// to reach them.

import { cashFlow } from './bank'
import type { Profile } from './model'
import { overview } from './portfolio'
import type { PriceBook } from './prices'

export type GoalKind = 'net_worth' | 'btc' | 'cash' | 'debt_free'

export interface Goal {
  id: string
  name: string
  kind: GoalKind
  /** EUR, or BTC for kind 'btc'. Ignored for debt_free (target is 0). */
  target: number
  /** Debt when the goal was set, so payoff progress can be measured. */
  startDebt?: number
  /** Free note from the user. Stays on the device, never sent to the model. */
  note?: string
  /** Date the user wants to get there by, YYYY-MM-DD. */
  due?: string
}

export interface GoalProgress {
  goal: Goal
  current: number
  target: number
  pct: number
  done: boolean
}

export function goalProgress(goals: Goal[], profile: Profile, priceEur: number, book: PriceBook | null): GoalProgress[] {
  const o = overview(profile, priceEur, book)
  const cash = o.allocation.find((s) => s.assetClass === 'cash')?.valueEur ?? 0
  return goals.map((goal) => {
    if (goal.kind === 'debt_free') {
      const start = goal.startDebt ?? o.liabilitiesEur
      const paid = Math.max(0, start - o.liabilitiesEur)
      const pct = start > 0 ? Math.min(100, (paid / start) * 100) : 100
      return { goal, current: o.liabilitiesEur, target: 0, pct, done: o.liabilitiesEur <= 0 }
    }
    const current = goal.kind === 'btc' ? o.bitcoin.btc : goal.kind === 'cash' ? cash : o.netWorthEur
    const pct = goal.target > 0 ? Math.max(0, Math.min(100, (current / goal.target) * 100)) : 0
    return { goal, current, target: goal.target, pct, done: current >= goal.target }
  })
}

/** Whole months from today to a date (at least 1 when the date is still ahead), or null when it has passed. */
export function monthsUntil(due: string, today: string): number | null {
  if (!due || due <= today) return null
  const [y1, m1, d1] = today.split('-').map(Number)
  const [y2, m2, d2] = due.split('-').map(Number)
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1) + (d2 > d1 ? 1 : 0))
}

/**
 * What is left to the target spread evenly over the months to the date: plain
 * arithmetic, no returns assumed. Null without a date, after it, or when done.
 */
export function perMonth(p: GoalProgress, today: string): number | null {
  if (p.done || !p.goal.due) return null
  const months = monthsUntil(p.goal.due, today)
  if (!months) return null
  const left = p.goal.kind === 'debt_free' ? p.current : p.target - p.current
  return left > 0 ? left / months : null
}

export interface GoalIdea { key: 'reserve' | 'net_worth' | 'debt_free' | 'btc'; kind: GoalKind; target: number }

const nextStep = (n: number, steps: number[]) => steps.find((s) => s > n * 1.05) ?? Math.ceil((n * 1.25) / steps[steps.length - 1]) * steps[steps.length - 1]

/** Goals proposed from the user's own numbers, skipping kinds they already track. */
export function goalIdeas(profile: Profile, priceEur: number, book: PriceBook | null): GoalIdea[] {
  const o = overview(profile, priceEur, book)
  const have = new Set((profile.goals ?? []).map((g) => g.kind))
  const out: GoalIdea[] = []
  const months = cashFlow(profile.banks ?? []).slice(-3)
  const spend = months.length ? months.reduce((s, m) => s + m.spendingEur, 0) / months.length : 0
  if (!have.has('cash') && spend > 0) out.push({ key: 'reserve', kind: 'cash', target: Math.ceil((spend * 6) / 500) * 500 })
  if (!have.has('net_worth') && o.netWorthEur > 0) out.push({ key: 'net_worth', kind: 'net_worth', target: nextStep(o.netWorthEur, [10000, 25000, 50000, 100000, 150000, 200000, 250000, 500000, 750000, 1000000]) })
  if (!have.has('debt_free') && o.liabilitiesEur > 0) out.push({ key: 'debt_free', kind: 'debt_free', target: 0 })
  if (!have.has('btc') && o.bitcoin.btc > 0) out.push({ key: 'btc', kind: 'btc', target: nextStep(o.bitcoin.btc, [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 21]) })
  return out
}
