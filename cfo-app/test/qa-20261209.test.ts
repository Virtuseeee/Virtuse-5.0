// UX review of 9 December 2026: subscription before paid calls, one minus sign,
// Slovak without abbreviations, one Bitcoin daily change, typed amounts.
import { describe, expect, it } from 'vitest'
import * as Fm from '../src/core/format'

// Intl puts no-break spaces between the number and the sign; compare with plain spaces.
const sp = (x: string) => x.replace(/[\u00a0\u202f]/g, ' ')
const F = {
  ...Fm,
  eur: (...a: Parameters<typeof Fm.eur>) => sp(Fm.eur(...a)),
  pct: (...a: Parameters<typeof Fm.pct>) => sp(Fm.pct(...a)),
  eurShort: (...a: Parameters<typeof Fm.eurShort>) => sp(Fm.eurShort(...a)),
}
import { mustPay, saveSub, subActive } from '../src/core/subscription'
import { ask } from '../src/core/ask'
import { parseRule } from '../src/core/rules'
import { withBtcChange, type PriceBook } from '../src/core/prices'
import { annaProfile } from '../src/data/demo'
import { app } from '../src/ui/strings-app'
import priceData from '../src/data/prices.json'

const KEY = 'vcfo-1TestSubscription0001-0123456789abcdef01234567'
function memStore() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const BOOK = priceData as PriceBook

describe('P1-2: nothing paid is sent without an active subscription', () => {
  it('no subscription on this device: the call must not be sent', () => {
    const store = memStore()
    expect(subActive(store)).toBe(false)
    expect(mustPay('staging.virtuse.com', store, true)).toBe(true)
  })
  it('an inactive key still blocks; an active one lets the call through', () => {
    const store = memStore()
    saveSub({ key: KEY, active: false, plan: 'month', until: null, ends: false, checkedAt: 1 }, store)
    expect(mustPay('virtuse.com', store, true)).toBe(true)
    saveSub({ key: KEY, active: true, plan: 'month', until: '2027-01-09', ends: false, checkedAt: 1 }, store)
    expect(mustPay('virtuse.com', store, true)).toBe(false)
  })
  it('with the subscription switched off there is nothing to pay', () => {
    expect(mustPay('staging.virtuse.com', memStore(), false)).toBe(false)
  })
})

describe('P2-7: one minus sign', () => {
  it('euros, money and percent use the typographic minus', () => {
    expect(F.eur(-24.9, 'sk', 2)).toBe('−24,90 €')
    expect(F.eur(-24.9, 'en', 2)).toBe('−€24.90')
    expect(F.money(-71, 'USD', 'sk')).toContain('−')
    expect(F.pct(-2.49, 'sk', 2)).toBe('−2,49 %')
    expect(F.eur(-1, 'sk')).not.toContain('-')
  })
})

describe('P1-6: Slovak without abbreviations or numeric dates', () => {
  it('chart axis in words', () => {
    expect(F.eurShort(75000, 'sk')).toBe('75 tisíc €')
    expect(F.eurShort(1_200_000, 'sk')).toBe('1,2 milióna €')
    expect(F.eurShort(2_000_000, 'sk')).toBe('2 milióny €')
    expect(F.eurShort(1_000_000, 'sk')).toBe('1 milión €')
    expect(F.eurShort(-75000, 'sk')).toBe('−75 tisíc €')
    expect(F.eurShort(500, 'sk')).toBe('500 €')
  })
  it('months by name', () => {
    expect(F.month('2026-09', 'sk')).toBe('september 2026')
    expect(F.month('2026-11', 'sk', true)).toBe('november')
    expect(F.month('2026-09', 'en')).toBe('September 2026')
  })
  it('the Radar templates and ideas use the formal address and still read as rules', () => {
    const t = app('sk')
    for (const [, text] of t.ruleTemplates as [string, string][]) {
      expect(text.startsWith('Dajte vedieť')).toBe(true)
      expect(parseRule(text, ['BTC']), text).not.toBeNull()
    }
  })
  it('no abbreviations in the Slovak texts the review named', () => {
    const t = JSON.stringify(app('sk'))
    for (const bad of ['Daj vedieť', 'FIFO', 'IBKR', 'napr.', '×']) expect(t, bad).not.toContain(bad)
  })
})

describe('P1-5 and P2-7: one Bitcoin price and daily change', () => {
  it('the live 24-hour change replaces the last close for Bitcoin only', () => {
    const b = withBtcChange(BOOK, 4.537)
    const btc = b.prices.instruments.find((i) => i.id === 'BTC')!
    expect(btc.changePct).toBe(4.54)
    expect(btc.liveChange).toBe(true)
    const other = b.prices.instruments.find((i) => i.id !== 'BTC')!
    expect(other).toEqual(BOOK.prices.instruments.find((i) => i.id === other.id))
  })
  it('an answer names the Bitcoin price it used next to the price file', () => {
    const a = ask('Aký je môj čistý majetok?', annaProfile(), 45469, BOOK, 'sk', 'Cena Bitcoinu 45 469 €: živá cena CoinGecko o 14:05')
    const at = a.sources.indexOf('Cena Bitcoinu 45 469 €: živá cena CoinGecko o 14:05')
    expect(at).toBeGreaterThanOrEqual(0)
    expect(a.sources[at + 1]).toMatch(/^Cenník Virtuse/)
  })
})

describe('P2-8: typed amounts', () => {
  it('comma and dot, spaces between thousands', () => {
    expect(F.parseAmount('12 346,50')).toBe(12346.5)
    expect(F.parseAmount('12346,5')).toBe(12346.5)
    expect(F.parseAmount('12346.50')).toBe(12346.5)
    expect(F.parseAmount('12.346,50')).toBe(12346.5)
    expect(F.parseAmount('12 346,50 €')).toBe(12346.5)
    expect(F.parseAmount('')).toBeUndefined()
    expect(F.parseAmount('abc')).toBeUndefined()
  })
})
