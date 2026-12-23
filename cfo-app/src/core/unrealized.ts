// "Tax estimate calculation" as in CFO Silvia, kept to what the data supports:
// the gain if everything were sold today, per asset, where the purchase cost is
// known. A tax figure is worked out for Bitcoin only (Slovak bands and health
// levy); for securities and other assets only the gain is shown, because their
// tax depends on how long they were held and other conditions the app cannot see.

import { manualBtc, manualType, manualValueEur } from './manual'
import type { Profile } from './model'
import type { Overview } from './portfolio'
import { revalue, type PriceBook } from './prices'
import { BROKER_NAMES } from './brokers'
import { bandTax, SK_BANDS_2026, SK_HEALTH_RATE, skBands } from './tax-sk'

export type GainKind = 'bitcoin' | 'security' | 'other'
export interface GainRow {
  key: string
  kind: GainKind
  label: string
  where: string
  valueEur: number
  costEur: number
  gainEur: number
  /** Estimated tax if sold today. Null where the app does not work one out. */
  taxEur: number | null
}

export interface Unrealized {
  rows: GainRow[]
  /** Net Bitcoin gain the tax is worked out from (never below zero). */
  btcGainEur: number
  taxEur: number
  adjustedNetWorthEur: number
  /** Gain on rows without a tax figure. */
  otherGainEur: number
}

export function unrealized(profile: Profile, priceEur: number, book: PriceBook | null, o: Overview, year = 2026): Unrealized {
  const rows: GainRow[] = []
  const row = (key: string, kind: GainKind, label: string, where: string, valueEur: number, costEur: number) => rows.push({ key, kind, label, where, valueEur, costEur, gainEur: valueEur - costEur, taxEur: kind === 'bitcoin' ? 0 : null })

  // Bitcoin from the exchange export: what is still held against what was paid net of sales.
  const importedBtc = Math.max(0, o.bitcoin.btc - profile.extraBtc - manualBtc(profile))
  if (profile.txs.length && importedBtc > 0) row('btc:import', 'bitcoin', 'Bitcoin', 'Kraken', importedBtc * priceEur, o.bitcoin.netInvestedEur)
  for (const m of profile.manualAssets) {
    if (!m.costEur) continue
    const t = manualType(m)
    const value = manualValueEur(m, priceEur, book)
    row(`m:${m.id}`, t === 'bitcoin' ? 'bitcoin' : t === 'public' ? 'security' : 'other', m.name, '', value, m.costEur)
  }
  for (const b of profile.brokers) {
    for (const h of revalue(b, book).holdings) {
      if (!h.costEur || h.basis === 'cost' || h.basis === 'none') continue
      row(`${b.source}:${h.symbol}`, 'security', h.symbol, BROKER_NAMES[b.source], h.valueEur, h.costEur)
    }
  }

  const btcRows = rows.filter((r) => r.kind === 'bitcoin')
  const btcGainEur = Math.max(0, btcRows.reduce((s, r) => s + r.gainEur, 0))
  const taxEur = btcGainEur > 0 ? bandTax(btcGainEur, skBands(year) ?? SK_BANDS_2026) + btcGainEur * (SK_HEALTH_RATE[year] ?? 0.16) : 0
  // The tax is shared among the Bitcoin rows that are in profit, by their gain.
  const positive = btcRows.reduce((s, r) => s + Math.max(0, r.gainEur), 0)
  for (const r of btcRows) r.taxEur = positive > 0 ? (taxEur * Math.max(0, r.gainEur)) / positive : 0
  rows.sort((a, b) => b.gainEur - a.gainEur)
  return { rows, btcGainEur, taxEur, adjustedNetWorthEur: o.netWorthEur - taxEur, otherGainEur: rows.filter((r) => r.kind !== 'bitcoin').reduce((s, r) => s + r.gainEur, 0) }
}
