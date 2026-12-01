import { describe, expect, it } from 'vitest'
import { emptyProfile } from '../src/core/model'
import { radarIdeas } from '../src/core/radar-ideas'
import { parseRule } from '../src/core/rules'
import type { PortfolioRow } from '../src/core/holdings'

const row = (symbol: string, valueEur: number, sharePct: number): PortfolioRow => ({ key: symbol, symbol, where: 'x', source: 'manual', quantity: 1, valueEur, sharePct, basis: 'btc' })
const rows = [row('VWCE', 40000, 20), row('BTC', 90000, 45), row('SXR8', 10000, 5), row('EIMI', 2000, 1)]

describe('radarIdeas', () => {
  it('gives nothing for an empty profile', () => {
    expect(radarIdeas(emptyProfile(), { rows: [], netWorthEur: 0, cashEur: 0, btcFeePct: 0 }, 'sk')).toEqual([])
  })
  it('derives thresholds from the numbers', () => {
    const ideas = radarIdeas(emptyProfile(), { rows, netWorthEur: 178430, cashEur: 23351, btcFeePct: 0.8 }, 'sk')
    const by = Object.fromEntries(ideas.map((i) => [i.key, i]))
    expect(Object.keys(by)).toEqual(['move:BTC', 'move:VWCE', 'move:SXR8', 'share:BTC', 'networth', 'cash', 'fee'])
    expect(by['share:BTC'].value).toBe(50)
    expect(by.networth.value).toBe(160000)
    expect(by.cash.value).toBe(12000)
    expect(by.fee.value).toBe(2)
  })
  it('every proposed text is understood by the rule parser, in both languages', () => {
    for (const lang of ['sk', 'en'] as const) {
      for (const idea of radarIdeas(emptyProfile(), { rows, netWorthEur: 178430, cashEur: 23351, btcFeePct: 0.8 }, lang)) {
        const rule = parseRule(idea.text, rows.map((r) => r.symbol))
        expect(rule, idea.text).not.toBeNull()
        expect(rule!.value, idea.text).toBe(idea.value)
        expect(rule!.kind, idea.text).toBe({ move: 'move', share: 'share_above', networth: 'networth_below', cash: 'cash_below', expense: 'expense_above', fee: 'btc_fee_above' }[idea.key.split(':')[0]])
        if (idea.symbol) expect(rule!.symbol).toBe(idea.symbol)
      }
    }
  })
})
