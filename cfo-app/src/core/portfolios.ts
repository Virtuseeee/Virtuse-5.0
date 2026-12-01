// Portfolios: groups of accounts and assets that belong to one person or one
// entity (a company, a trust). Every item sits in exactly one portfolio; items
// without one belong to the first, "main" portfolio. Kept in the profile only.

import type { Profile } from './model'

export type Owner = 'person' | 'entity'
export const PERSON_TYPES = ['self', 'partner', 'child', 'parent', 'other'] as const
export const ENTITY_TYPES = ['sro', 'trade', 'as', 'trust', 'other'] as const

export interface Portfolio {
  id: string
  /** Empty for the main portfolio until the user names it. */
  name: string
  owner: Owner
  type: string
  notes?: string
}

export const MAIN = 'main'
export type Scope = 'all' | string

/** All portfolios, the main one first. Never empty. */
export function portfolios(p: Profile): Portfolio[] {
  const saved = p.portfolios ?? []
  const main = saved.find((x) => x.id === MAIN) ?? { id: MAIN, name: '', owner: 'person' as Owner, type: 'self' }
  return [main, ...saved.filter((x) => x.id !== MAIN)]
}

/** The portfolio an item belongs to; an unknown or missing id means the main one. */
export function portfolioOf(item: { portfolioId?: string }, p: Profile): string {
  const id = item.portfolioId
  return id && id !== MAIN && (p.portfolios ?? []).some((x) => x.id === id) ? id : MAIN
}

/** The profile as seen through one portfolio. Imported Bitcoin trades belong to the main one. */
export function scopeProfile(p: Profile, scope: Scope): Profile {
  if (scope === 'all' || portfolios(p).length < 2) return p
  const mine = (x: { portfolioId?: string }) => portfolioOf(x, p) === scope
  const main = scope === MAIN
  return {
    ...p,
    txs: main ? p.txs : [],
    extraBtc: main ? p.extraBtc : 0,
    manualAssets: p.manualAssets.filter(mine),
    liabilities: p.liabilities.filter(mine),
    brokers: p.brokers.filter(mine),
    banks: (p.banks ?? []).filter(mine),
    // Daily snapshots are taken for everything together.
    snapshots: undefined,
  }
}

export function savePortfolio(p: Profile, item: Portfolio): Profile {
  const list = p.portfolios ?? []
  return { ...p, portfolios: list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item] }
}

/** Removes a portfolio; what was in it moves to the main one. The main one stays. */
export function removePortfolio(p: Profile, id: string): Profile {
  if (id === MAIN) return p
  const back = <T extends { portfolioId?: string }>(x: T): T => (x.portfolioId === id ? { ...x, portfolioId: undefined } : x)
  return {
    ...p,
    portfolios: (p.portfolios ?? []).filter((x) => x.id !== id),
    manualAssets: p.manualAssets.map(back),
    liabilities: p.liabilities.map(back),
    brokers: p.brokers.map(back),
    banks: p.banks?.map(back),
  }
}

export function itemCount(p: Profile, id: string): number {
  const mine = (x: { portfolioId?: string }) => portfolioOf(x, p) === id
  return p.manualAssets.filter(mine).length + p.liabilities.filter(mine).length + p.brokers.filter(mine).length + (p.banks ?? []).filter(mine).length + (id === MAIN && p.txs.length ? 1 : 0)
}
