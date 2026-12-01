// Data model for the Virtuse CFO prototype.
//
// Everything in src/core runs only in the browser (or in tests) and never
// talks to the network. It is the "trust layer" meant to be published as
// open source later: raw rows, addresses and transaction ids stay here.

import type { BrokerAccount } from './brokers'
import type { Goal } from './goals'
import type { Rule } from './rules'
import type { Snapshot } from './history'
import type { BankAccount } from './bank'
import type { Chat } from './chat'
import type { Portfolio } from './portfolios'

export type AssetClass =
  | 'bitcoin'
  | 'cash'
  | 'stocks'
  | 'real_estate'
  | 'pension'
  | 'other'

export const ASSET_CLASSES: AssetClass[] = [
  'bitcoin',
  'cash',
  'stocks',
  'real_estate',
  'pension',
  'other',
]

export type TxKind = 'buy' | 'sell' | 'deposit' | 'withdrawal' | 'other'

/** One normalized Bitcoin movement taken from an exchange export. */
export interface Tx {
  /** Stable id inside the app (the exchange's own ref). Never uploaded. */
  id: string
  source: 'kraken'
  /** ISO 8601, UTC. */
  time: string
  kind: TxKind
  /** BTC moved, always positive. 0 for fiat-only rows. */
  btc: number
  /** EUR paid (buy) or received (sell). 0 when no EUR side. */
  eur: number
  /** Fee in EUR, converted at the trade price when the exchange charged BTC. */
  feeEur: number
  /** Fee charged in BTC (for example a network withdrawal fee). */
  feeBtc: number
}

/** What kind of asset a hand-entered item is (the "Add asset" picker). */
export type ManualType =
  | 'bank'
  | 'real_estate'
  | 'vehicle'
  | 'bitcoin'
  | 'public'
  | 'private'
  | 'metals'
  | 'collectibles'
  | 'business'
  | 'other'

/** An asset the user types in by hand (savings, flat, pension, ETF account). */
export interface ManualAsset {
  id: string
  name: string
  assetClass: AssetClass
  /** Full value in EUR (before the ownership share). Ignored for Bitcoin, which uses `btc`. */
  valueEur: number
  /** Picker type. Older saved items have none; it is inferred from assetClass. */
  type?: ManualType
  /** Bitcoin held in this wallet or exchange (type 'bitcoin'). */
  btc?: number
  /** Ticker or ISIN for listed holdings; valued from the price file when it matches. */
  symbol?: string
  quantity?: number
  /** Share the user owns, 0–100. Missing = 100. */
  ownershipPct?: number
  costEur?: number
  /** YYYY-MM-DD */
  boughtOn?: string
  /** Free details from the form (property type, city, custody, …). Never uploaded. */
  detail?: Record<string, string>
  /** Portfolio it belongs to. Missing = the main one. */
  portfolioId?: string
}

export type DebtType = 'credit_card' | 'mortgage_loan' | 'other'

export interface Liability {
  id: string
  name: string
  kind: 'mortgage' | 'loan' | 'btc_loan'
  balanceEur: number
  /** Picker type. Missing = mortgage_loan. */
  type?: DebtType
  ratePct?: number
  monthlyEur?: number
  detail?: Record<string, string>
  portfolioId?: string
}

/** Everything the app knows about one person. Kept only on the device. */
export interface Profile {
  version: 1
  label: string
  country: string
  txs: Tx[]
  /** BTC the user holds that no imported file explains (typed in). */
  extraBtc: number
  manualAssets: ManualAsset[]
  liabilities: Liability[]
  /** Broker accounts from XTB, IBKR, Trading 212 exports. One per broker. */
  brokers: BrokerAccount[]
  /** Goals and Radar rules the user set. Optional for older saved vaults. */
  goals?: Goal[]
  rules?: Rule[]
  /** One net-worth snapshot per day the app was opened (own data only). */
  snapshots?: Snapshot[]
  /** Bank accounts from statement CSVs (later: PSD2 sandbox). */
  banks?: BankAccount[]
  /** Ask-your-CFO chats, saved with the profile (encrypted). */
  chats?: Chat[]
  /** Price-file instrument ids the user follows on the dashboard. */
  watchlist?: string[]
  /** Portfolios (a person or an entity). Missing = one main portfolio. */
  portfolios?: Portfolio[]
}

export function emptyProfile(label = ''): Profile {
  return {
    version: 1,
    label,
    country: 'SK',
    txs: [],
    extraBtc: 0,
    manualAssets: [],
    liabilities: [],
    brokers: [],
  }
}
