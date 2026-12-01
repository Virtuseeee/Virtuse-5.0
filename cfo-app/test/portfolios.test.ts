import { describe, expect, it } from 'vitest'
import { emptyProfile, type Profile } from '../src/core/model'
import { itemCount, itemsIn, MAIN, matches, moveItems, portfolioOf, portfolios, removePortfolio, savePortfolio, scopeProfile } from '../src/core/portfolios'

const base = (): Profile => ({
  ...emptyProfile(),
  extraBtc: 0.5,
  manualAssets: [
    { id: 'a', name: 'Flat', assetClass: 'real_estate', valueEur: 200000 },
    { id: 'b', name: 'Company account', assetClass: 'cash', valueEur: 30000, portfolioId: 'co' },
    { id: 'c', name: 'Orphan', assetClass: 'cash', valueEur: 10, portfolioId: 'gone' },
  ],
  liabilities: [{ id: 'l', name: 'Company loan', kind: 'loan', balanceEur: 5000, portfolioId: 'co' }],
  portfolios: [{ id: 'co', name: 'Moja s.r.o.', owner: 'entity', type: 'sro' }],
})

describe('portfolios', () => {
  it('always has the main portfolio first', () => {
    expect(portfolios(emptyProfile()).map((x) => x.id)).toEqual([MAIN])
    expect(portfolios(base()).map((x) => x.id)).toEqual([MAIN, 'co'])
  })
  it('puts items with a missing or unknown portfolio in the main one', () => {
    const p = base()
    expect(p.manualAssets.map((a) => portfolioOf(a, p))).toEqual([MAIN, 'co', MAIN])
  })
  it('scopes a profile to one portfolio; typed Bitcoin stays in the main one', () => {
    const p = base()
    const co = scopeProfile(p, 'co')
    expect(co.manualAssets.map((a) => a.id)).toEqual(['b'])
    expect(co.liabilities).toHaveLength(1)
    expect(co.extraBtc).toBe(0)
    const main = scopeProfile(p, MAIN)
    expect(main.manualAssets.map((a) => a.id)).toEqual(['a', 'c'])
    expect(main.liabilities).toHaveLength(0)
    expect(main.extraBtc).toBe(0.5)
    expect(scopeProfile(p, 'all')).toBe(p)
  })
  it('every item is in exactly one scope', () => {
    const p = base()
    const total = portfolios(p).reduce((s, x) => s + scopeProfile(p, x.id).manualAssets.length, 0)
    expect(total).toBe(p.manualAssets.length)
  })
  it('saves, renames and removes; removed items go back to the main portfolio', () => {
    let p = savePortfolio(base(), { id: 'co', name: 'Firma', owner: 'entity', type: 'sro' })
    expect(p.portfolios).toHaveLength(1)
    expect(p.portfolios![0].name).toBe('Firma')
    p = savePortfolio(p, { id: MAIN, name: 'Ras', owner: 'person', type: 'self' })
    expect(portfolios(p)[0].name).toBe('Ras')
    expect(itemCount(p, 'co')).toBe(2)
    p = removePortfolio(p, 'co')
    expect(portfolios(p).map((x) => x.id)).toEqual([MAIN])
    expect(p.manualAssets.every((a) => portfolioOf(a, p) === MAIN)).toBe(true)
    expect(p.liabilities[0].portfolioId).toBeUndefined()
    expect(removePortfolio(p, MAIN)).toBe(p)
  })
})

describe('moving items between portfolios', () => {
  it('lists what sits in a portfolio', () => {
    const p = base()
    expect(itemsIn(p, 'co').map((i) => i.key)).toEqual(['asset:b', 'liability:l'])
    expect(itemsIn(p, MAIN).map((i) => i.key)).toEqual(['asset:a', 'asset:c'])
  })
  it('moves only the chosen items and keeps the totals of everything together', () => {
    const p = base()
    const q = moveItems(moveItems(p, ['asset:a'], 'co'), ['liability:l'], MAIN)
    expect(itemsIn(q, 'co').map((i) => i.key)).toEqual(['asset:a', 'asset:b'])
    expect(itemsIn(q, MAIN).map((i) => i.key)).toEqual(['asset:c', 'liability:l'])
    expect(q.manualAssets.length + q.liabilities.length).toBe(p.manualAssets.length + p.liabilities.length)
    expect(q.liabilities[0].portfolioId).toBeUndefined()
  })
  it('does nothing for a portfolio that does not exist', () => {
    const p = base()
    expect(moveItems(p, ['asset:a'], 'nope')).toBe(p)
  })
  it('searches without case and accents', () => {
    expect(matches('ucet', 'Bežný účet')).toBe(true)
    expect(matches(' TATRA ', undefined, 'Tatra banka')).toBe(true)
    expect(matches('', 'anything')).toBe(true)
    expect(matches('xtb', 'Kraken')).toBe(false)
  })
})
