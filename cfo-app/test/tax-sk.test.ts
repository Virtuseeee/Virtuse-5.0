import { describe, expect, it } from 'vitest'
import type { Tx } from '../src/core/model'
import { bandTax, SK_BANDS_2026, skBands, skTaxYears } from '../src/core/tax-sk'

const tx = (time: string, kind: Tx['kind'], btc: number, eur: number, feeEur = 0, feeBtc = 0): Tx =>
  ({ id: time, source: 'kraken', time, kind, btc, eur, feeEur, feeBtc })

describe('bandTax (2026 bands for § 8 income)', () => {
  it('applies 19 / 25 / 30 / 35 % by slice', () => {
    expect(bandTax(10_000)).toBe(1900)
    expect(bandTax(43_983.32)).toBeCloseTo(43_983.32 * 0.19, 2)
    expect(bandTax(50_000)).toBeCloseTo(43_983.32 * 0.19 + (50_000 - 43_983.32) * 0.25, 2)
    expect(bandTax(100_000)).toBeCloseTo(43_983.32 * 0.19 + (60_349.21 - 43_983.32) * 0.25 + (75_010.32 - 60_349.21) * 0.3 + (100_000 - 75_010.32) * 0.35, 1)
    expect(bandTax(0)).toBe(0)
  })
})

describe('skBands (limits follow the subsistence minimum of the tax year)', () => {
  it('reproduces the 2026 limits published by the tax office', () => {
    expect(SK_BANDS_2026.map((b) => b[0])).toEqual([43_983.32, 60_349.21, 75_010.32, Infinity])
    expect(skBands(2026)).toEqual(SK_BANDS_2026)
  })
  it('uses the 2027 subsistence minimum of 295.22 € for 2027', () => {
    expect(skBands(2027)!.map((b) => b[0])).toEqual([45_700.06, 62_704.73, 77_938.08, Infinity])
    expect(bandTax(50_000, skBands(2027)!)).toBe(9758)
  })
  it('has no bands for years without a checked subsistence minimum', () => {
    expect(skBands(2025)).toBeNull()
    expect(skBands(2028)).toBeNull()
  })
})

describe('skTaxYears', () => {
  it('uses FIFO lots with buy fees in the cost and sale fees off the proceeds', () => {
    const years = skTaxYears([
      tx('2025-01-10T10:00:00Z', 'buy', 0.1, 4000, 10),
      tx('2025-06-10T10:00:00Z', 'buy', 0.1, 6000, 10),
      tx('2026-03-01T10:00:00Z', 'sell', 0.15, 12000, 30),
    ])
    expect(years).toHaveLength(1)
    const y = years[0]
    expect(y.year).toBe(2026)
    // 0.1 from the first lot (4010) + 0.05 from the second (3005)
    expect(y.costEur).toBe(7015)
    expect(y.proceedsEur).toBe(11970)
    expect(y.netEur).toBe(4955)
    expect(y.incomeTaxEur).toBeCloseTo(4955 * 0.19, 2)
    expect(y.healthEur).toBeCloseTo(4955 * 0.16, 2)
    expect(y.dueDate).toBe('2027-03-31')
  })

  it('taxes a 2027 sale with the 2027 bands and flags them as computed', () => {
    const years = skTaxYears([
      tx('2026-01-10T10:00:00Z', 'buy', 1, 30_000),
      tx('2026-05-01T10:00:00Z', 'sell', 0.2, 16_000),
      tx('2027-02-01T10:00:00Z', 'sell', 0.8, 74_000),
    ])
    const y27 = years.find((y) => y.year === 2027)!
    const y26 = years.find((y) => y.year === 2026)!
    // 2027: gain 74,000 - 24,000 = 50,000; 45,700.06 at 19 % and the rest at 25 %
    expect(y27.baseEur).toBe(50_000)
    expect(y27.incomeTaxEur).toBe(9758)
    expect(y27.incomeTaxEur).not.toBe(bandTax(50_000, SK_BANDS_2026))
    expect(y27.bandsComputed).toBe(true)
    expect(y27.healthEur).toBe(8000)
    expect(y27.dueDate).toBe('2028-03-31')
    expect(y26.bandsComputed).toBe(false)
    expect(y26.incomeTaxEur).toBe(1900)
  })

  it('counts a losing year as zero and leaves earlier years without bands', () => {
    const years = skTaxYears([
      tx('2024-01-10T10:00:00Z', 'buy', 0.1, 6000),
      tx('2025-02-01T10:00:00Z', 'sell', 0.05, 2000),
    ])
    expect(years[0]).toMatchObject({ year: 2025, netEur: -1000, baseEur: 0, incomeTaxEur: null, healthRate: 0.15, healthEur: 0 })
  })

  it('takes a withdrawal fee from the oldest lot and flags sales without known cost', () => {
    const years = skTaxYears([
      tx('2026-01-01T10:00:00Z', 'buy', 0.01, 800),
      tx('2026-01-02T10:00:00Z', 'withdrawal', 0.009, 0, 0, 0.001),
      tx('2026-02-01T10:00:00Z', 'sell', 0.02, 1800),
    ])
    expect(years[0].uncoveredBtc).toBeCloseTo(0.011, 9)
    expect(years[0].costEur).toBeCloseTo(720, 6)
  })
})

import { ask } from '../src/core/ask'
import { DEFAULT_RADAR, radarItems } from '../src/core/radar'
import { nickProfile } from '../src/data/demo'

describe('tax in ask and radar (Nick sold 0.06 BTC in Sept 2026)', () => {
  const nick = nickProfile()
  it('answers a tax question with the 2026 figures and the deadline', () => {
    const a = ask('Koľko zaplatím daň?', nick, 80000, null, 'sk')
    expect(a.kind).toBe('answer')
    expect(a.lines[0]).toMatch(/^Rok 2026: predaje/)
    expect(a.lines.join(' ')).toMatch(/31 marca 2027/)
  })
  it('puts the filing reminder on the Radar until the deadline', () => {
    const codes = (today: string) => radarItems(nick, 80000, null, { ...DEFAULT_RADAR, today }).map((i) => i.code)
    expect(codes('2026-11-26')).toContain('tax_due')
    expect(codes('2027-04-01')).not.toContain('tax_due')
  })
})
