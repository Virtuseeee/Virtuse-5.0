import { describe, expect, it } from 'vitest'
import { artifacts, type Chat } from '../src/core/chat'
import { overview } from '../src/core/portfolio'
import { radarItems, DEFAULT_RADAR } from '../src/core/radar'
import { skTaxYears } from '../src/core/tax-sk'
import { buildSummary } from '../src/core/upload'
import { assetCategories } from '../src/core/manual'
import { nickProfile } from '../src/data/demo'

const nick = nickProfile()
const PRICE = 56117

describe('one story across pages (Nick)', () => {
  it('fees: exact totals on screen, rounded to tens only in the summary', () => {
    const o = overview(nick, PRICE, null)
    const s = buildSummary(nick, PRICE, null)
    expect(o.bitcoin.feesEur).toBeCloseTo(300.81, 2)
    expect(o.brokers.feesEur).toBeCloseTo(0.4, 2)
    expect(s.fees_paid_eur).toBe(300)
    expect(s.broker_fees_eur).toBe(0)
  })
  it('real estate share is the same figure in Radar and in the allocation', () => {
    const o = overview(nick, PRICE, null)
    const cat = assetCategories(nick, PRICE, null, o.bitcoin.valueEur).find((c) => c.key === 'real_estate')!
    const note = radarItems(nick, PRICE, null, { ...DEFAULT_RADAR, concentrationPct: 50, today: '2026-12-01' }).find((r) => r.code === 'real_estate')!
    expect(note.vars.pct).toBe(Math.round(cat.pct * 10) / 10)
  })
  it('tax: the 2026 figures reconcile to the cent', () => {
    const y = skTaxYears(nick.txs).find((x) => x.year === 2026)!
    expect(y.baseEur).toBeCloseTo(2131.57, 2)
    expect(y.incomeTaxEur).toBeCloseTo(Math.round(y.baseEur * 0.19 * 100) / 100, 2)
    expect(y.healthEur).toBeCloseTo(Math.round(y.baseEur * 0.16 * 100) / 100, 2)
  })
})

describe('artifacts', () => {
  it('lists attached files and kept answers', () => {
    const chats: Chat[] = [{ id: 'c1', title: 'Majetok', msgs: [
      { role: 'user', text: 'Aký je môj čistý majetok?', files: [{ name: 'zmluva.pdf', size: 10, from: 'device' }] },
      { role: 'cfo', text: '', saved: true, answer: { kind: 'answer', lines: ['Čistý majetok 1 €.'], sources: [] } },
      { role: 'cfo', text: '', answer: { kind: 'answer', lines: ['x'], sources: [] } },
    ] }]
    const a = artifacts(chats)
    expect(a.map((x) => x.kind)).toEqual(['file', 'answer'])
    expect(a[1].title).toBe('Aký je môj čistý majetok?')
    expect(a[1].text).toBe('Čistý majetok 1 €.')
  })
})
