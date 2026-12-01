// Hand-entered assets and debts: their type, live value and the categories the
// dashboard groups them into (the same groups as the "Add asset" picker).

import type { AssetClass, DebtType, Liability, ManualAsset, ManualType, Profile } from './model'
import { bankBalance } from './bank'
import { findInstrument, revalue, toEur, type PriceBook } from './prices'

export const MANUAL_TYPES: ManualType[] = ['bank', 'real_estate', 'vehicle', 'bitcoin', 'public', 'private', 'metals', 'collectibles', 'business', 'other']
export const DEBT_TYPES: DebtType[] = ['credit_card', 'mortgage_loan', 'other']

/** Type of an item saved before the picker existed. */
export function manualType(a: ManualAsset): ManualType {
  if (a.type) return a.type
  const byClass: Record<AssetClass, ManualType> = { bitcoin: 'bitcoin', cash: 'bank', stocks: 'public', real_estate: 'real_estate', pension: 'other', other: 'other' }
  return byClass[a.assetClass]
}

export function debtType(l: Liability): DebtType {
  return l.type ?? 'mortgage_loan'
}

/** Asset class a picker type counts as in the overview. */
export function classFor(type: ManualType, detail: Record<string, string> = {}): AssetClass {
  switch (type) {
    case 'bank': return detail.accountType === 'brokerage' ? 'stocks' : 'cash'
    case 'real_estate': return 'real_estate'
    case 'bitcoin': return 'bitcoin'
    case 'public': return 'stocks'
    case 'other': return detail.otherType === 'pension' ? 'pension' : 'other'
    default: return 'other'
  }
}

/** Price-file match for a listed holding typed in by hand. */
export function manualInstrument(a: ManualAsset, book: PriceBook | null) {
  if (!a.symbol) return null
  const s = a.symbol.trim()
  return findInstrument({ symbol: s, isin: /^[A-Z]{2}[A-Z0-9]{9}\d$/i.test(s) ? s : undefined }, book)
}

/** Value in EUR today, after the ownership share. Bitcoin uses the live BTC price;
 * a listed holding with ticker and quantity uses the price file when it matches. */
export function manualValueEur(a: ManualAsset, btcPriceEur: number, book: PriceBook | null): number {
  const share = Math.min(100, Math.max(0, a.ownershipPct ?? 100)) / 100
  let v = Math.max(0, a.valueEur || 0)
  if (manualType(a) === 'bitcoin') v = Math.max(0, a.btc ?? 0) * btcPriceEur
  else if (a.quantity && a.quantity > 0) {
    const ins = manualInstrument(a, book)
    const eur = ins ? toEur(a.quantity * ins.price, ins.currency, book) : null
    if (eur !== null) v = eur
  }
  return v * share
}

/** BTC typed in as wallets or exchanges (counted with the imported Bitcoin). */
export function manualBtc(profile: Profile): number {
  return profile.manualAssets.reduce((s, a) => s + (manualType(a) === 'bitcoin' ? Math.max(0, a.btc ?? 0) * Math.min(100, Math.max(0, a.ownershipPct ?? 100)) / 100 : 0), 0)
}

export type AssetCategory = 'public' | 'real_estate' | 'cash' | 'bitcoin' | 'vehicle' | 'private' | 'metals' | 'collectibles' | 'business' | 'pension' | 'other'
export const ASSET_CATEGORIES: AssetCategory[] = ['public', 'real_estate', 'cash', 'bitcoin', 'vehicle', 'private', 'metals', 'collectibles', 'business', 'pension', 'other']

export interface CategorySlice<C extends string> { key: C; valueEur: number; pct: number; count: number }

function slices<C extends string>(order: C[], sums: Map<C, { v: number; n: number }>): CategorySlice<C>[] {
  const total = [...sums.values()].reduce((s, x) => s + x.v, 0)
  return order
    .map((key) => ({ key, valueEur: sums.get(key)?.v ?? 0, count: sums.get(key)?.n ?? 0, pct: total > 0 ? ((sums.get(key)?.v ?? 0) / total) * 100 : 0 }))
    .filter((x) => x.valueEur > 0)
    .sort((a, b) => b.valueEur - a.valueEur)
}

/** Everything the user owns, in the picker's groups. `btcValueEur` = all Bitcoin (imports + typed in). */
export function assetCategories(profile: Profile, btcPriceEur: number, book: PriceBook | null, btcValueEur: number): CategorySlice<AssetCategory>[] {
  const sums = new Map<AssetCategory, { v: number; n: number }>()
  const add = (k: AssetCategory, v: number, n = 1) => {
    if (!(v > 0)) return
    const cur = sums.get(k) ?? { v: 0, n: 0 }
    sums.set(k, { v: cur.v + v, n: cur.n + n })
  }
  add('bitcoin', btcValueEur, 0)
  for (const raw of profile.brokers ?? []) {
    const b = revalue(raw, book).account
    add('public', b.investedValueEur)
    add('cash', b.cashEur)
  }
  for (const acc of profile.banks ?? []) add('cash', Math.max(0, bankBalance([acc])))
  for (const a of profile.manualAssets) {
    const t = manualType(a)
    if (t === 'bitcoin') { const cur = sums.get('bitcoin'); if (cur) cur.n++; continue }
    const v = manualValueEur(a, btcPriceEur, book)
    const cat: AssetCategory = t === 'bank' ? (a.assetClass === 'stocks' ? 'public' : 'cash') : t === 'other' ? (a.assetClass === 'pension' ? 'pension' : 'other') : t
    add(cat, v)
  }
  const btc = sums.get('bitcoin')
  if (btc && btc.n === 0) btc.n = 1
  return slices(ASSET_CATEGORIES, sums)
}

export function debtCategories(profile: Profile): CategorySlice<DebtType>[] {
  const sums = new Map<DebtType, { v: number; n: number }>()
  for (const l of profile.liabilities) {
    const k = debtType(l)
    const cur = sums.get(k) ?? { v: 0, n: 0 }
    sums.set(k, { v: cur.v + Math.max(0, l.balanceEur), n: cur.n + 1 })
  }
  return slices(DEBT_TYPES, sums)
}

/** Liability `kind` for a picker type and the loan kind chosen in the form. */
export function kindFor(type: DebtType, loanKind?: string): Liability['kind'] {
  if (type === 'mortgage_loan') return loanKind === 'mortgage' ? 'mortgage' : loanKind === 'btc_loan' ? 'btc_loan' : 'loan'
  return 'loan'
}
