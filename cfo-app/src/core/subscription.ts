// Virtuse CFO subscription. Paid: the AI answers and the bank connection.
// Everything else runs on the device and is free.
//
// The app has no accounts. After the payment (Stripe Checkout) the Worker gives
// a subscription key; it is kept in this browser and sent with the two paid
// calls. The key says nothing about the user's finances, and it is not part of
// the encrypted profile, so it also works before a profile exists.

import { FLAGS } from './flags'

export const SUB_ENDPOINTS = {
  staging: 'https://virtuse-newsletter-staging.virtuse-ai.workers.dev/cfo/sub/',
  production: 'https://virtuse-newsletter.virtuse-ai.workers.dev/cfo/sub/',
} as const

/** Staging and production each talk to their own Worker; the `paid` switch hides the whole part. */
export function subEndpoint(host: string, on: boolean = FLAGS.paid): string | null {
  if (!on) return null
  if (host === 'staging.virtuse.com' || host === 'localhost' || host === '127.0.0.1') return SUB_ENDPOINTS.staging
  if (host === 'virtuse.com' || host === 'www.virtuse.com') return SUB_ENDPOINTS.production
  return null
}

export type Plan = 'month' | 'year'

export interface SubState {
  key: string
  active: boolean
  plan: Plan | null
  /** Last day of the paid period, YYYY-MM-DD. */
  until: string | null
  /** True when the subscription is set to end and will not renew. */
  ends: boolean
  checkedAt: number
}

const STORE_KEY = 'vcfo-sub'
const KEY_RE = /^vcfo-[A-Za-z0-9]{8,64}-[a-f0-9]{24}$/

export const looksLikeKey = (text: string): boolean => KEY_RE.test(text.trim())

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const storage = (): Store | null => {
  try { return localStorage } catch { return null }
}

export function loadSub(store: Store | null = storage()): SubState | null {
  try {
    const raw = store?.getItem(STORE_KEY)
    const s = raw ? (JSON.parse(raw) as Partial<SubState>) : null
    if (!s || typeof s.key !== 'string' || !KEY_RE.test(s.key)) return null
    return { key: s.key, active: s.active === true, plan: s.plan === 'year' ? 'year' : s.plan === 'month' ? 'month' : null, until: typeof s.until === 'string' ? s.until : null, ends: s.ends === true, checkedAt: Number(s.checkedAt) || 0 }
  } catch {
    return null
  }
}

export function saveSub(s: SubState, store: Store | null = storage()): void {
  try { store?.setItem(STORE_KEY, JSON.stringify(s)) } catch { /* storage blocked: the key lives until the tab closes */ }
}

export function clearSub(store: Store | null = storage()): void {
  try { store?.removeItem(STORE_KEY) } catch { /* nothing to clear */ }
}

/** True only when this device holds a paid, active subscription. Checked before every paid call, so nothing is sent without one. */
export function subActive(store: Store | null = storage()): boolean {
  return loadSub(store)?.active === true
}

/** True when a paid call must not be sent: the subscription is on for this site and this device has no active one. */
export function mustPay(host: string, store: Store | null = storage(), on: boolean = FLAGS.paid): boolean {
  return !!subEndpoint(host, on) && !subActive(store)
}

/** The key to send with a paid call, or undefined. */
export function subKey(store: Store | null = storage()): string | undefined {
  return loadSub(store)?.key
}

export type SubError = { ok: false; reason: 'off' | 'limit' | 'unknown' | 'unpaid' | 'error' }
export type SubResult<T> = { ok: true; value: T } | SubError

async function post<T>(base: string, action: string, body: unknown, fetcher: typeof fetch): Promise<SubResult<T>> {
  try {
    const res = await fetcher(base + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) })
    if (res.status === 503) return { ok: false, reason: 'off' }
    if (res.status === 429) return { ok: false, reason: 'limit' }
    if (res.status === 404) return { ok: false, reason: 'unknown' }
    if (res.status === 402) return { ok: false, reason: 'unpaid' }
    if (!res.ok) return { ok: false, reason: 'error' }
    return { ok: true, value: (await res.json()) as T }
  } catch {
    return { ok: false, reason: 'error' }
  }
}

interface View { active?: boolean; plan?: string; until?: string | null; ends?: boolean }
const toState = (key: string, v: View, now: number): SubState => ({ key, active: v.active === true, plan: v.plan === 'year' ? 'year' : v.plan === 'month' ? 'month' : null, until: typeof v.until === 'string' ? v.until : null, ends: v.ends === true, checkedAt: now })

/** Opens Stripe Checkout: resolves the URL to go to. */
export const startCheckout = (base: string, plan: Plan, lang: string, f: typeof fetch = fetch) => post<{ url: string }>(base, 'checkout', { plan, lang }, f)

/** After the return from Stripe: the key for a paid Checkout Session. */
export async function claimKey(base: string, sessionId: string, lang: string, f: typeof fetch = fetch, now = Date.now()): Promise<SubResult<SubState>> {
  const r = await post<View & { key?: string }>(base, 'claim', { session_id: sessionId, lang }, f)
  if (!r.ok) return r
  if (typeof r.value.key !== 'string' || !KEY_RE.test(r.value.key)) return { ok: false, reason: 'error' }
  return { ok: true, value: toState(r.value.key, r.value, now) }
}

/** Is this key still paid? `fresh` skips the Worker's one-hour cache. */
export async function checkKey(base: string, key: string, lang: string, fresh = false, f: typeof fetch = fetch, now = Date.now()): Promise<SubResult<SubState>> {
  const r = await post<View>(base, 'status', { key: key.trim(), lang, fresh }, f)
  return r.ok ? { ok: true, value: toState(key.trim(), r.value, now) } : r
}

/** Stripe's customer portal: cancel, change the card, invoices. */
export const openPortal = (base: string, key: string, lang: string, f: typeof fetch = fetch) => post<{ url: string }>(base, 'portal', { key, lang }, f)

/** ?sub=<Checkout Session id> or ?sub=cancel on the way back from Stripe. */
export function readSubReturn(search: string): { session: string } | 'cancel' | null {
  const v = new URLSearchParams(search).get('sub')
  if (!v) return null
  if (v === 'cancel') return 'cancel'
  return /^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(v) ? { session: v } : null
}
