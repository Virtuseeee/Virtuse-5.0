import { describe, expect, it } from 'vitest'
import { basePoint, changeOver, monthEnd, periodStart, type Point } from '../src/core/periods'
import { setupDone, setupPct } from '../src/core/setup'
import { annaProfile } from '../src/data/demo'
import { btcHistory } from '../src/core/history'
import priceData from '../src/data/prices.json'

const TODAY = '2026-12-01'
const monthly: Point[] = ['2025-11', '2025-12', '2026-01', '2026-06', '2026-08', '2026-09', '2026-10', '2026-11'].map((m, i) => ({ date: monthEnd(m, TODAY), value: 1000 + i * 100 }))

describe('periods', () => {
  it('knows where each period starts', () => {
    expect(periodStart('7d', TODAY)).toBe('2026-11-24')
    expect(periodStart('30d', TODAY)).toBe('2026-11-01')
    expect(periodStart('6m', TODAY)).toBe('2026-06-01')
    expect(periodStart('ytd', TODAY)).toBe('2025-12-31')
    expect(periodStart('1y', TODAY)).toBe('2025-12-01')
    expect(monthEnd('2026-12', TODAY)).toBe(TODAY)
    expect(monthEnd('2026-02', TODAY)).toBe('2026-02-28')
  })
  it('compares with the month-end nearest to the start of the period', () => {
    expect(basePoint(monthly, '30d', TODAY)?.date).toBe('2026-10-31')
    expect(basePoint(monthly, '90d', TODAY)?.date).toBe('2026-08-31')
    expect(basePoint(monthly, '6m', TODAY)?.date).toBe('2026-06-30')
    expect(basePoint(monthly, 'ytd', TODAY)?.date).toBe('2025-12-31')
    expect(basePoint(monthly, '1y', TODAY)?.date).toBe('2025-11-30')
    expect(basePoint(monthly, 'all', TODAY)?.date).toBe('2025-11-30')
    expect(changeOver(monthly, 2000, '30d', TODAY)).toBe(2000 - 1600)
  })
  it('gives no figure when no point is near the start', () => {
    // Monthly points cannot tell a 7-day change in the middle of a month.
    expect(changeOver(monthly, 2000, '7d', '2026-12-15')).toBeNull()
    expect(changeOver([], 2000, '1y', TODAY)).toBeNull()
    expect(changeOver([{ date: TODAY, value: 5 }], 2000, 'all', TODAY)).toBeNull()
  })
  it('uses daily snapshots when they exist', () => {
    const daily: Point[] = Array.from({ length: 10 }, (_, i) => ({ date: `2026-11-${String(21 + i).padStart(2, '0')}`, value: 100 + i }))
    expect(basePoint(daily, '7d', TODAY)?.date).toBe('2026-11-24')
  })
  it('the demo profile: 30 days and one year both have a month-end to compare with', () => {
    const anna = annaProfile()
    const pts = btcHistory(anna.txs, (priceData as { btcMonthlyEur?: Record<string, number> }).btcMonthlyEur, TODAY).map((p) => ({ date: monthEnd(p.month, TODAY), value: p.valueEur }))
    expect(basePoint(pts, '30d', TODAY)?.date).toBe('2026-10-31')
    expect(basePoint(pts, '1y', TODAY)?.date).toBe('2025-11-30')
  })
})

describe('setup checklist', () => {
  it('depends on the data only', () => {
    const flags = { docs: false, research: false, vault: false, wrote: false }
    const done = setupDone(annaProfile(), flags)
    expect(done).toEqual({ account: true, chat: false, radar: true, goal: true, document: false, analysis: false, saved: false, wrote: false })
    expect(setupPct(done)).toBe(38)
    expect(setupPct(setupDone(annaProfile(), { ...flags, research: true }))).toBe(50)
  })
})
