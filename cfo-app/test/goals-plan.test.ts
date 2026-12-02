import { describe, expect, it } from 'vitest'
import { goalIdeas, goalProgress, monthsUntil, perMonth } from '../src/core/goals'
import { emptyProfile, type Profile } from '../src/core/model'

const p: Profile = {
  ...emptyProfile(),
  extraBtc: 0.3,
  manualAssets: [{ id: 'c', name: 'Účet', assetClass: 'cash', valueEur: 4000 }],
  liabilities: [{ id: 'l', name: 'Úver', kind: 'loan', balanceEur: 6000 }],
  banks: [{ id: 'b', name: 'Bežný', txs: [
    { date: '2026-10-05', amountEur: -900, description: 'x', category: 'housing' },
    { date: '2026-11-05', amountEur: -1100, description: 'x', category: 'housing' },
  ] }],
}

describe('goal dates', () => {
  it('counts months to the date', () => {
    expect(monthsUntil('2027-12-01', '2026-12-01')).toBe(12)
    expect(monthsUntil('2026-12-20', '2026-12-01')).toBe(1)
    expect(monthsUntil('2027-01-15', '2026-12-01')).toBe(2)
    expect(monthsUntil('2026-12-01', '2026-12-01')).toBeNull()
    expect(monthsUntil('', '2026-12-01')).toBeNull()
  })
  it('spreads what is left over the months, with no returns assumed', () => {
    const goals = [
      { id: 'a', name: 'Rezerva', kind: 'cash' as const, target: 10000, due: '2027-12-01' },
      { id: 'b', name: 'Bez dlhov', kind: 'debt_free' as const, target: 0, startDebt: 6000, due: '2027-06-01' },
      { id: 'c', name: 'Bez dátumu', kind: 'cash' as const, target: 10000 },
      { id: 'd', name: 'Hotovo', kind: 'cash' as const, target: 1000, due: '2027-06-01' },
    ]
    const [a, b, c, d] = goalProgress(goals, { ...p, goals }, 50000, null)
    expect(perMonth(a, '2026-12-01')).toBe(500)
    expect(perMonth(b, '2026-12-01')).toBe(1000)
    expect(perMonth(c, '2026-12-01')).toBeNull()
    expect(perMonth(d, '2026-12-01')).toBeNull()
  })
})

describe('goalIdeas', () => {
  it('proposes from the numbers and skips kinds already tracked', () => {
    const ideas = goalIdeas(p, 50000, null)
    expect(ideas.map((i) => i.key)).toEqual(['reserve', 'net_worth', 'debt_free'])
    expect(ideas[0].target).toBe(6000)
    expect(ideas[1].target).toBe(25000)
    // no proposed Bitcoin goal: a target to hold more of one asset comes from the person
    expect(ideas.some((i) => i.kind === 'btc')).toBe(false)
    const left = goalIdeas({ ...p, goals: [{ id: 'x', name: 'x', kind: 'cash', target: 1 }] }, 50000, null)
    expect(left.map((i) => i.key)).toEqual(['net_worth', 'debt_free'])
  })
  it('gives nothing for an empty profile', () => {
    expect(goalIdeas(emptyProfile(), 50000, null)).toEqual([])
  })
})
