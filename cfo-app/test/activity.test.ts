import { describe, expect, it } from 'vitest'
import { activity, filterActivity, periodStart, summarize } from '../src/core/activity'
import { cashFlow } from '../src/core/bank'
import { emptyProfile, type Profile } from '../src/core/model'
import { annaProfile } from '../src/data/demo'

const p: Profile = {
  ...emptyProfile(),
  txs: [
    { id: 'a', source: 'kraken', time: '2026-11-03T10:00:00Z', kind: 'buy', btc: 0.01, eur: 600, feeEur: 1, feeBtc: 0 },
    { id: 'b', source: 'kraken', time: '2026-11-20T10:00:00Z', kind: 'withdrawal', btc: 0.01, eur: 0, feeEur: 0, feeBtc: 0.00001 },
  ],
  banks: [{ id: 'k', name: 'Bežný účet', txs: [
    { date: '2026-11-01', amountEur: 2500, description: 'Mzda', category: 'income' },
    { date: '2026-11-05', amountEur: -700, description: 'Nájom', category: 'housing' },
    { date: '2026-11-06', amountEur: -600, description: 'Kraken', category: 'investing' },
    { date: '2026-10-10', amountEur: -120, description: 'Tesco', category: 'groceries' },
  ] }],
}

describe('activity', () => {
  it('merges bank and Bitcoin rows, newest first', () => {
    const rows = activity(p)
    expect(rows).toHaveLength(6)
    expect(rows[0].date).toBe('2026-11-20')
    expect(rows.find((r) => r.id === 'btc:a')!.amountEur).toBe(-600)
    expect(rows[0].amountEur).toBe(0)
  })
  it('totals leave out transfers, investing and Bitcoin trades', () => {
    const s = summarize(activity(p))
    expect(s.incomeEur).toBe(2500)
    expect(s.spendingEur).toBe(820)
    expect(s.netEur).toBe(1680)
    expect(s.byCategory.map((c) => c.key)).toEqual(['housing', 'groceries'])
    expect(s.months.map((m) => m.month)).toEqual(['2026-10', '2026-11'])
  })
  it('agrees with cashFlow on the demo profile', () => {
    const demo = annaProfile()
    const s = summarize(activity(demo))
    const cf = cashFlow(demo.banks ?? [])
    expect(Math.round(s.spendingEur)).toBe(Math.round(cf.reduce((x, m) => x + m.spendingEur, 0)))
    expect(Math.round(s.incomeEur)).toBe(Math.round(cf.reduce((x, m) => x + m.incomeEur, 0)))
  })
  it('filters by period, account, category and text', () => {
    const rows = activity(p)
    expect(periodStart('ytd', '2026-12-01')).toBe('2026-01-01')
    expect(periodStart('30d', '2026-12-01')).toBe('2026-11-01')
    expect(filterActivity(rows, { period: '30d' }, '2026-12-01')).toHaveLength(5)
    expect(filterActivity(rows, { account: 'Kraken' }, '2026-12-01')).toHaveLength(2)
    expect(filterActivity(rows, { category: 'housing' }, '2026-12-01')).toHaveLength(1)
    expect(filterActivity(rows, { search: 'tesco' }, '2026-12-01')).toHaveLength(1)
  })
})
