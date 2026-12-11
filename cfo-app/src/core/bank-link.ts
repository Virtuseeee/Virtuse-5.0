// Bank accounts read through Enable Banking (PSD2 account information, read-only),
// either directly or through Igdrasil, depending on the Worker (CFO_BANK_PROVIDER).
// With Igdrasil the Worker answers `banks` with { hosted: true }: Igdrasil shows
// its own bank picker, and the bank sends the person back with
// ?connection_id=…&status=… instead of ?code=…&state=….
//
// The Virtuse Worker only signs the calls and passes the answers through; it
// stores nothing. The session id that lets the app refresh an account lives in
// the profile, which is encrypted on the device like everything else.
// Balances and transactions end up in the same BankAccount shape as a CSV
// statement, so cash flow, Radar and Ask work the same for both.

import { categorize, type BankAccount, type BankTx } from './bank'
import { FLAGS } from './flags'
import { subKey } from './subscription'

export const BANK_ENDPOINTS = {
  staging: 'https://virtuse-newsletter-staging.virtuse-ai.workers.dev/cfo/bank/',
  production: 'https://virtuse-newsletter.virtuse-ai.workers.dev/cfo/bank/',
} as const

/** Staging and production each talk to their own Worker; the `bank` switch closes both. */
export function bankEndpoint(host: string, on: boolean = FLAGS.bank): string | null {
  if (!on) return null
  if (host === 'staging.virtuse.com') return BANK_ENDPOINTS.staging
  if (host === 'virtuse.com' || host === 'www.virtuse.com') return BANK_ENDPOINTS.production
  return null
}

export interface BankInfo {
  name: string
  country: string
  psu_types: ('personal' | 'business')[]
  max_consent_s: number | null
  sandbox: boolean
  beta: boolean
}

export interface LinkedAccountInfo {
  uid: string
  key: string
  name: string
  iban_tail: string | null
  currency: string | null
  /** Igdrasil only: null until the first fetch from the bank has finished. */
  synced_at?: string | null
}

export type BankProvider = 'enablebanking' | 'igdrasil'

export interface SessionInfo {
  session_id: string
  valid_until: string | null
  aspsp: { name: string; country: string }
  accounts: LinkedAccountInfo[]
}

export interface AccountData {
  balance: { amount: number; currency: string; type: string; date: string | null } | null
  txs: { date: string; amount: number; currency: string; description: string }[]
  pending: number
  more: boolean
  date_from: string
}

export type BankError = { ok: false; reason: 'off' | 'limit' | 'pay' | 'expired' | 'error'; code?: string }
export type BankResult<T> = { ok: true; value: T } | BankError

async function post<T>(base: string, action: string, body: unknown, fetcher: typeof fetch, timeoutMs = 45_000): Promise<BankResult<T>> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetcher(base + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...(body as object), key: subKey() }), signal: ctrl.signal })
    let data: unknown = null
    try { data = await res.json() } catch { data = null }
    const code = typeof (data as { code?: unknown })?.code === 'string' ? (data as { code: string }).code : undefined
    if (res.status === 503) return { ok: false, reason: 'off' }
    if (res.status === 429) return { ok: false, reason: 'limit' }
    if (res.status === 402) return { ok: false, reason: 'pay' }
    if (res.status === 410) return { ok: false, reason: 'expired', code }
    if (!res.ok || !data) return { ok: false, reason: 'error', code }
    return { ok: true, value: data as T }
  } catch {
    return { ok: false, reason: 'error' }
  } finally {
    clearTimeout(timer)
  }
}

export const listBanks = (base: string, country: string, f: typeof fetch = fetch) =>
  post<{ banks: BankInfo[]; hosted?: boolean }>(base, 'banks', { country }, f)

/** Igdrasil: a link to its own bank picker. The connection id comes back on the return. */
export const startHosted = (base: string, lang: string, f: typeof fetch = fetch) =>
  post<{ url: string; connection_id: string }>(base, 'start', { lang }, f)

export const openConnection = (base: string, connectionId: string, f: typeof fetch = fetch) => post<SessionInfo>(base, 'session', { connection_id: connectionId }, f)

export const startAuth = (base: string, bank: BankInfo, psuType: 'personal' | 'business', state: string, lang: string, f: typeof fetch = fetch) =>
  post<{ url: string }>(base, 'start', { aspsp: { name: bank.name, country: bank.country }, psu_type: psuType, state, max_consent_s: bank.max_consent_s ?? undefined, lang }, f)

export const openSession = (base: string, code: string, f: typeof fetch = fetch) => post<SessionInfo>(base, 'session', { code }, f)

export const accountData = (base: string, sessionId: string, account: string, dateFrom: string | undefined, f: typeof fetch = fetch) =>
  post<AccountData>(base, 'data', { session_id: sessionId, account, date_from: dateFrom }, f, 60_000)

/** erase (Igdrasil): also deletes everything Igdrasil holds for this subscriber. */
export const endSession = (base: string, sessionId: string, f: typeof fetch = fetch, erase = false) =>
  post<{ ok: boolean }>(base, 'end', erase ? { session_id: sessionId, erase: true } : { session_id: sessionId }, f)

/* ------------------------------------------------- the trip to the bank and back */

const PENDING_KEY = 'vcfo-bank-auth'
const PENDING_MAX_MS = 30 * 60_000

export interface PendingAuth {
  state: string
  bank: string
  country: string
  at: number
}

export function newState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Only the bank's name and a random state, no personal data, for the trip to the bank. */
export function savePending(p: PendingAuth, store: Pick<Storage, 'setItem'> = sessionStorage): void {
  try { store.setItem(PENDING_KEY, JSON.stringify(p)) } catch { /* storage blocked */ }
}

export function takePending(state: string, now = Date.now(), store: Pick<Storage, 'getItem' | 'removeItem'> = sessionStorage): PendingAuth | null {
  try {
    const raw = store.getItem(PENDING_KEY)
    store.removeItem(PENDING_KEY)
    const p = raw ? (JSON.parse(raw) as PendingAuth) : null
    if (!p || p.state !== state || now - p.at > PENDING_MAX_MS) return null
    return p
  } catch {
    return null
  }
}

export interface BankReturn {
  provider: BankProvider
  code: string | null
  /** Enable Banking: our random state. Igdrasil: the connection id. */
  state: string | null
  error: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function readReturn(search: string): BankReturn | null {
  const q = new URLSearchParams(search)
  const conn = q.get('connection_id')
  if (conn && UUID.test(conn)) {
    const status = q.get('status') || ''
    return { provider: 'igdrasil', code: null, state: conn.toLowerCase(), error: status === 'connected' ? null : status || 'failed' }
  }
  if (!q.has('state') || (!q.has('code') && !q.has('error'))) return null
  return { provider: 'enablebanking', code: q.get('code'), state: q.get('state'), error: q.get('error') }
}

/** Igdrasil fetches from the bank right after the connection; the balance can take a minute. */
export const needsResync = (acc: LinkedAccountInfo, data: AccountData) => data.balance === null && !acc.synced_at

/* ------------------------------------------------------------- into the profile */

export function toBankAccount(session: SessionInfo, acc: LinkedAccountInfo, data: AccountData, previous?: BankAccount, provider: BankProvider = previous?.link?.provider ?? 'enablebanking'): BankAccount {
  const fresh: BankTx[] = data.txs
    .filter((t) => !t.currency || t.currency === 'EUR')
    .map((t) => ({ date: t.date, amountEur: t.amount, description: t.description, category: categorize(t.description, t.amount) }))
  const kept = (previous?.txs ?? []).filter((t) => t.date < data.date_from)
  const txs = [...kept, ...fresh].sort((a, b) => a.date.localeCompare(b.date))
  const label = acc.name || (acc.iban_tail ? `•••• ${acc.iban_tail}` : '')
  const dates = txs.map((t) => t.date)
  return {
    id: `${provider === 'igdrasil' ? 'ig' : 'eb'}:${acc.key}`,
    name: [session.aspsp.name, label].filter(Boolean).join(' · '),
    txs,
    balanceEur: data.balance && data.balance.currency === 'EUR' ? data.balance.amount : previous?.balanceEur,
    period: dates.length ? `${dates[0]} – ${dates[dates.length - 1]}` : undefined,
    link: {
      provider,
      sessionId: session.session_id,
      accountUid: acc.uid,
      bank: session.aspsp.name,
      country: session.aspsp.country,
      validUntil: session.valid_until,
      refreshedAt: new Date().toISOString(),
    },
  }
}

/** Replaces accounts with the same id and keeps the rest. */
export function mergeBanks(current: BankAccount[] | undefined, incoming: BankAccount[]): BankAccount[] {
  const ids = new Set(incoming.map((a) => a.id))
  const kept = new Map((current ?? []).map((a) => [a.id, a.portfolioId]))
  // A refreshed account stays in the portfolio the user put it in.
  return [...(current ?? []).filter((a) => !ids.has(a.id)), ...incoming.map((a) => (kept.get(a.id) && !a.portfolioId ? { ...a, portfolioId: kept.get(a.id) } : a))]
}

export const isEur = (acc: LinkedAccountInfo) => !acc.currency || acc.currency === 'EUR'
