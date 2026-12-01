// One list of everything the user holds that has a market price:
// Bitcoin from exchange imports plus positions from every broker.

import { BROKER_NAMES, type BrokerSource } from './brokers'
import type { Profile } from './model'
import { bitcoinFacts } from './portfolio'
import { revalue, type PriceBook, type ValueBasis } from './prices'
import { manualInstrument, manualType, manualValueEur } from './manual'

export interface PortfolioRow {
  key: string
  symbol: string
  name?: string
  where: string
  source: BrokerSource | 'kraken' | 'manual'
  quantity: number
  valueEur: number
  /** Share of all assets (the overview's total), in percent. */
  sharePct: number
  changePct?: number
  basis: ValueBasis | 'btc'
}

export function portfolioRows(profile: Profile, priceEur: number, book: PriceBook | null, assetsEur: number): PortfolioRow[] {
  const rows: PortfolioRow[] = []
  const btc = bitcoinFacts(profile, priceEur)
  if (btc.btc > 0) {
    rows.push({
      key: 'btc',
      symbol: 'BTC',
      name: 'Bitcoin',
      where: [profile.txs.length ? 'Kraken' : '', ...profile.manualAssets.filter((a) => manualType(a) === 'bitcoin').map((a) => a.name)].filter(Boolean).join(', ') || '—',
      source: 'kraken',
      quantity: btc.btc,
      valueEur: btc.valueEur,
      sharePct: 0,
      changePct: book?.prices.instruments.find((i) => i.id === 'BTC')?.changePct,
      basis: 'btc',
    })
  }
  for (const acc of profile.brokers ?? []) {
    for (const h of revalue(acc, book).holdings) {
      rows.push({
        key: `${acc.source}:${h.symbol}`,
        symbol: h.symbol,
        name: h.instrumentName ?? h.name,
        where: BROKER_NAMES[acc.source],
        source: acc.source,
        quantity: h.quantity,
        valueEur: h.valueEur,
        sharePct: 0,
        changePct: h.changePct,
        basis: h.basis,
      })
    }
  }
  // Listed holdings typed in by hand that the price file knows.
  for (const a of profile.manualAssets) {
    if (manualType(a) !== 'public' || !a.quantity) continue
    const ins = manualInstrument(a, book)
    if (!ins) continue
    rows.push({
      key: `manual:${a.id}`,
      symbol: ins.id,
      name: ins.name,
      where: a.name,
      source: 'manual',
      quantity: a.quantity,
      valueEur: manualValueEur(a, priceEur, book),
      sharePct: 0,
      changePct: ins.changePct,
      basis: 'price',
    })
  }
  for (const r of rows) r.sharePct = assetsEur > 0 ? (r.valueEur / assetsEur) * 100 : 0
  return rows.sort((a, b) => b.valueEur - a.valueEur)
}

/** Euro move today, worked back from the value after the move. */
export function dayMoveEur(r: PortfolioRow): number {
  if (r.changePct === undefined) return 0
  return r.valueEur - r.valueEur / (1 + r.changePct / 100)
}
