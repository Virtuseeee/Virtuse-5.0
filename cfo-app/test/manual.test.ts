import { describe, expect, it } from 'vitest'
import { assetCategories, classFor, debtCategories, kindFor, manualBtc, manualType, manualValueEur } from '../src/core/manual'
import { emptyProfile, type Profile } from '../src/core/model'
import { overview } from '../src/core/portfolio'
import { buildAiContext } from '../src/core/ai-context'
import { buildSummary } from '../src/core/upload'
import type { PriceBook } from '../src/core/prices'

const BOOK: PriceBook = {
  builtAt: '2026-11-30',
  fx: { source: 'ECB', date: '2026-11-28', perEur: { USD: 1.1 } },
  prices: { source: 'test', instruments: [
    { id: 'VWCE', isin: 'IE00BK5BQT80', name: 'Vanguard FTSE All-World', aliases: ['VWCE', 'VWCE.DE'], price: 150, currency: 'EUR', date: '2026-11-28', changePct: 1 },
    { id: 'AAPL', name: 'Apple', aliases: ['AAPL'], price: 220, currency: 'USD', date: '2026-11-28' },
  ] },
}
const PRICE = 50_000

function profile(): Profile {
  const p = emptyProfile('t')
  p.manualAssets = [
    { id: 'a', name: 'Chata', type: 'real_estate', assetClass: 'real_estate', valueEur: 200_000, ownershipPct: 50, detail: { city: 'Poprad' } },
    { id: 'b', name: 'Trezor', type: 'bitcoin', assetClass: 'bitcoin', valueEur: 0, btc: 0.5 },
    { id: 'c', name: 'ETF', type: 'public', assetClass: 'stocks', valueEur: 1, symbol: 'IE00BK5BQT80', quantity: 10 },
    { id: 'd', name: 'Auto', type: 'vehicle', assetClass: 'other', valueEur: 20_000 },
    { id: 'e', name: 'Sporenie', assetClass: 'cash', valueEur: 5_000 }, // saved before types existed
  ]
  p.liabilities = [
    { id: 'l1', name: 'Karta', type: 'credit_card', kind: 'loan', balanceEur: 1_000 },
    { id: 'l2', name: 'Hypo', kind: 'mortgage', balanceEur: 60_000 },
  ]
  return p
}

describe('hand-entered assets', () => {
  it('values property at the ownership share, Bitcoin at the live price, listed holdings from the price file', () => {
    const p = profile()
    expect(manualValueEur(p.manualAssets[0], PRICE, BOOK)).toBe(100_000)
    expect(manualValueEur(p.manualAssets[1], PRICE, BOOK)).toBe(25_000)
    expect(manualValueEur(p.manualAssets[2], PRICE, BOOK)).toBe(1_500)
    expect(manualValueEur({ ...p.manualAssets[2], symbol: 'AAPL', quantity: 11 }, PRICE, BOOK)).toBeCloseTo(2_200)
    expect(manualValueEur({ ...p.manualAssets[2], symbol: 'UNKNOWN' }, PRICE, BOOK)).toBe(1)
  })

  it('counts typed-in BTC with the Bitcoin facts, not twice', () => {
    const p = profile()
    expect(manualBtc(p)).toBe(0.5)
    const o = overview(p, PRICE, BOOK)
    expect(o.bitcoin.btc).toBe(0.5)
    expect(o.assetsEur).toBe(100_000 + 25_000 + 1_500 + 20_000 + 5_000)
    expect(o.liabilitiesEur).toBe(61_000)
  })

  it('groups assets and debts like the picker', () => {
    const p = profile()
    const o = overview(p, PRICE, BOOK)
    const cats = assetCategories(p, PRICE, BOOK, o.bitcoin.valueEur)
    expect(Object.fromEntries(cats.map((c) => [c.key, c.valueEur]))).toEqual({ real_estate: 100_000, bitcoin: 25_000, vehicle: 20_000, cash: 5_000, public: 1_500 })
    expect(cats.reduce((s, c) => s + c.pct, 0)).toBeCloseTo(100)
    expect(debtCategories(p).map((d) => [d.key, d.valueEur])).toEqual([['mortgage_loan', 60_000], ['credit_card', 1_000]])
  })

  it('infers the type of older items and maps types to classes and kinds', () => {
    expect(manualType({ id: 'x', name: 'x', assetClass: 'pension', valueEur: 1 })).toBe('other')
    expect(classFor('other', { otherType: 'pension' })).toBe('pension')
    expect(classFor('bank', { accountType: 'brokerage' })).toBe('stocks')
    expect(classFor('metals')).toBe('other')
    expect(kindFor('mortgage_loan', 'btc_loan')).toBe('btc_loan')
    expect(kindFor('credit_card')).toBe('loan')
  })

  it('sends no names or details to the AI CFO or the upload summary', () => {
    const p = profile()
    for (const json of [JSON.stringify(buildAiContext(p, PRICE, BOOK, '2026-11-30')), JSON.stringify(buildSummary(p, PRICE, BOOK))]) {
      for (const word of ['Chata', 'Trezor', 'Poprad', 'Karta', 'IE00BK5BQT80', 'credit_card']) expect(json).not.toContain(word)
    }
  })
})
