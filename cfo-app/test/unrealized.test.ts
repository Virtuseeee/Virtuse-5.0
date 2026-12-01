import { describe, expect, it } from 'vitest'
import { emptyProfile, type Profile } from '../src/core/model'
import { overview } from '../src/core/portfolio'
import { bandTax } from '../src/core/tax-sk'
import { unrealized } from '../src/core/unrealized'
import { annaProfile } from '../src/data/demo'

const PRICE = 60000

describe('unrealized', () => {
  it('is empty without purchase costs', () => {
    const p: Profile = { ...emptyProfile(), extraBtc: 1, manualAssets: [{ id: 'a', name: 'Byt', assetClass: 'real_estate', valueEur: 200000 }] }
    const u = unrealized(p, PRICE, null, overview(p, PRICE, null))
    expect(u.rows).toEqual([])
    expect(u.taxEur).toBe(0)
    expect(u.adjustedNetWorthEur).toBe(260000)
  })
  it('works out a tax for Bitcoin only and nets losses against gains', () => {
    const p: Profile = {
      ...emptyProfile(),
      manualAssets: [
        { id: 'w1', name: 'Trezor', assetClass: 'bitcoin', type: 'bitcoin', valueEur: 0, btc: 0.5, costEur: 10000 },
        { id: 'w2', name: 'Coldcard', assetClass: 'bitcoin', type: 'bitcoin', valueEur: 0, btc: 0.1, costEur: 8000 },
        { id: 'f', name: 'Byt', assetClass: 'real_estate', type: 'real_estate', valueEur: 200000, costEur: 150000 },
      ],
    }
    const u = unrealized(p, PRICE, null, overview(p, PRICE, null))
    expect(u.btcGainEur).toBe(18000) // +20 000 and −2 000
    expect(u.taxEur).toBeCloseTo(bandTax(18000) + 18000 * 0.16, 6)
    const by = Object.fromEntries(u.rows.map((r) => [r.key, r]))
    expect(by['m:w1'].taxEur).toBeCloseTo(u.taxEur, 6)
    expect(by['m:w2'].taxEur).toBe(0)
    expect(by['m:f'].taxEur).toBeNull()
    expect(u.otherGainEur).toBe(50000)
    expect(u.rows[0].key).toBe('m:f')
    expect(u.adjustedNetWorthEur).toBeCloseTo(236000 - u.taxEur, 6)
  })
  it('rows of the demo profile add up', () => {
    const p = annaProfile()
    const o = overview(p, PRICE, null)
    const u = unrealized(p, PRICE, null, o)
    const btc = u.rows.filter((r) => r.kind === 'bitcoin')
    expect(btc.length).toBeGreaterThan(0)
    expect(btc.reduce((s, r) => s + (r.taxEur ?? 0), 0)).toBeCloseTo(u.taxEur, 6)
    for (const r of u.rows) expect(r.gainEur).toBeCloseTo(r.valueEur - r.costEur, 6)
  })
})
