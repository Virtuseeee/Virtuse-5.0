import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ask } from '../src/core/ask'
import { portfolioRows } from '../src/core/holdings'
import { overview } from '../src/core/portfolio'
import type { PriceBook } from '../src/core/prices'
import { DEFAULT_RADAR, radarItems } from '../src/core/radar'
import { radarText } from '../src/ui/strings-app'
import { nickProfile, DEMO_SCALE } from '../src/data/demo'

const book = JSON.parse(readFileSync(new URL('./fixtures/prices.json', import.meta.url), 'utf8')) as PriceBook
book.prices.instruments.find((i) => i.id === 'VWCE')!.changePct = -3
const nick = nickProfile()
const PRICE = 80000

describe('portfolio rows', () => {
  it('lists BTC and broker positions, largest first, with shares of all assets', () => {
    const o = overview(nick, PRICE, book)
    const rows = portfolioRows(nick, PRICE, book, o.assetsEur)
    expect(rows.map((r) => r.symbol)).toContain('BTC')
    expect(rows.map((r) => r.symbol)).toContain('VWCE.DE')
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].valueEur).toBeGreaterThanOrEqual(rows[i].valueEur)
    const vw = rows.find((r) => r.symbol === 'VWCE.DE')!
    expect(vw.sharePct).toBeCloseTo((9000 * DEMO_SCALE / o.assetsEur) * 100, 6)
  })
})

describe('radar', () => {
  const items = radarItems(nick, PRICE, book, { ...DEFAULT_RADAR, today: '2026-11-30' })
  const codes = items.map((i) => i.code)
  it('reports a big move, stale prices, debt, real estate share and own-wallet custody', () => {
    expect(codes).toContain('move')
    expect(items.find((i) => i.code === 'move')!.vars.symbol).toBe('VWCE.DE')
    expect(codes).toContain('prices_stale')
    expect(codes).toContain('debt_ratio')
    // No built-in threshold for a share: the property note needs the person's own one.
    expect(codes).not.toContain('real_estate')
    expect(radarItems(nick, PRICE, book, { ...DEFAULT_RADAR, concentrationPct: 50, today: '2026-11-30' }).map((i) => i.code)).toContain('real_estate')
    expect(codes).toContain('own_wallet')
  })
  it('share and fee notes stay off until the person sets a threshold', () => {
    expect(codes).not.toContain('concentration')
    expect(codes).not.toContain('cash_share')
    expect(codes).not.toContain('fees_btc')
    const own = radarItems(nick, PRICE, book, { ...DEFAULT_RADAR, concentrationPct: 5, cashPct: 1, feePct: 0.01, today: '2026-11-30' })
    const conc = own.find((i) => i.code === 'concentration')!
    expect(conc.vars.th).toBe(5)
    expect(radarText(conc, 'sk').why).toMatch(/Prah, ktorý ste nastavili: 5/)
    expect(radarText(own.find((i) => i.code === 'fees_btc')!, 'en').why).not.toMatch(/Fee Index|partner/i)
    expect(radarText(items.find((i) => i.code === 'move')!, 'en').why).toMatch(/daily-move threshold is 2/)
  })
  it('puts watch items first', () => {
    const firstInfo = items.findIndex((i) => i.level === 'info')
    expect(items.slice(firstInfo).every((i) => i.level === 'info')).toBe(true)
  })
  it('is quiet about stale prices the day they were built', () => {
    expect(radarItems(nick, PRICE, book, { ...DEFAULT_RADAR, today: '2026-11-20' }).map((i) => i.code)).not.toContain('prices_stale')
  })
})

describe('ask', () => {
  it('refuses advice in Slovak and English, with no numbers in the reply', () => {
    for (const [q, lang] of [['Mám kúpiť viac Bitcoinu?', 'sk'], ['Oplatí sa predať VWCE?', 'sk'], ['Should I sell my ETF?', 'en'], ['Kam pôjde cena?', 'sk']] as const) {
      const a = ask(q, nick, PRICE, book, lang)
      expect(a.kind, q).toBe('advice')
      expect(a.lines.join(' ')).not.toMatch(/\d/)
    }
  })
  it('answers net worth with the overview number and sources', () => {
    const o = overview(nick, PRICE, book)
    const a = ask('Aký je môj čistý majetok?', nick, PRICE, book, 'sk')
    expect(a.kind).toBe('answer')
    expect(a.lines[0]).toContain(new Intl.NumberFormat('sk-SK').format(Math.round(o.netWorthEur)).replace(/\s/g, ' '))
    expect(a.sources.length).toBeGreaterThan(0)
  })
  it('handles fees, moves, holdings, a broker and unknown questions', () => {
    expect(ask('Koľko som zaplatil na poplatkoch?', nick, PRICE, book, 'sk').lines[0]).toMatch(/poplatkoch/)
    expect(ask('What moved most today?', nick, PRICE, book, 'en').lines[1]).toMatch(/^VWCE\.DE: −3/)
    expect(ask('Aké sú moje najväčšie pozície?', nick, PRICE, book, 'sk').lines.length).toBeGreaterThan(1)
    expect(ask('Čo mám na XTB?', nick, PRICE, book, 'sk').lines[0]).toMatch(/^XTB/)
    expect(ask('Aké bude počasie?', nick, PRICE, book, 'sk').kind).toBe('unknown')
  })
})
