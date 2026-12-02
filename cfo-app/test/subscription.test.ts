import { describe, expect, it } from 'vitest'
import { checkKey, claimKey, clearSub, loadSub, looksLikeKey, readSubReturn, saveSub, startCheckout, subEndpoint, subKey, SUB_ENDPOINTS } from '../src/core/subscription'
import { askAi } from '../src/core/ai-client'
import type { AiContext } from '../src/core/ai-context'

const KEY = 'vcfo-1TestSubscription0001-0123456789abcdef01234567'
function memStore() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('subscription', () => {
  it('each site talks to its own Worker; the switch hides the part', () => {
    expect(subEndpoint('staging.virtuse.com', true)).toBe(SUB_ENDPOINTS.staging)
    expect(subEndpoint('virtuse.com', true)).toBe(SUB_ENDPOINTS.production)
    expect(subEndpoint('www.virtuse.com', true)).toBe(SUB_ENDPOINTS.production)
    expect(subEndpoint('virtuse.com', false)).toBeNull()
    expect(subEndpoint('evil.example', true)).toBeNull()
  })

  it('the key is kept in the browser and only a well-formed one is read back', () => {
    const store = memStore()
    expect(subKey(store)).toBeUndefined()
    saveSub({ key: KEY, active: true, plan: 'year', until: '2027-12-28', ends: false, checkedAt: 1 }, store)
    expect(subKey(store)).toBe(KEY)
    expect(loadSub(store)?.plan).toBe('year')
    store.setItem('vcfo-sub', JSON.stringify({ key: '<script>' }))
    expect(loadSub(store)).toBeNull()
    store.setItem('vcfo-sub', 'not json')
    expect(loadSub(store)).toBeNull()
    saveSub({ key: KEY, active: true, plan: 'month', until: null, ends: false, checkedAt: 1 }, store)
    clearSub(store)
    expect(subKey(store)).toBeUndefined()
    expect(looksLikeKey(` ${KEY} `)).toBe(true)
    expect(looksLikeKey('vcfo-short')).toBe(false)
  })

  it('the return from Stripe: a session id, a cancel, or nothing', () => {
    expect(readSubReturn('?sub=cs_test_a1b2c3d4e5f6g7h8')).toEqual({ session: 'cs_test_a1b2c3d4e5f6g7h8' })
    expect(readSubReturn('?sub=cancel')).toBe('cancel')
    expect(readSubReturn('?sub=javascript:alert(1)')).toBeNull()
    expect(readSubReturn('?code=x&state=y')).toBeNull()
  })

  it('claim and status turn the Worker answer into the stored state', async () => {
    const claimed = await claimKey('https://w/', 'cs_test_a1b2c3d4e5f6g7h8', 'sk', answer(200, { key: KEY, active: true, plan: 'year', until: '2027-12-28', ends: false }), 5)
    expect(claimed).toEqual({ ok: true, value: { key: KEY, active: true, plan: 'year', until: '2027-12-28', ends: false, checkedAt: 5 } })
    expect(await claimKey('https://w/', 'cs_test_a1b2c3d4e5f6g7h8', 'sk', answer(200, { key: 'bad' }))).toEqual({ ok: false, reason: 'error' })
    expect(await claimKey('https://w/', 'cs_test_a1b2c3d4e5f6g7h8', 'sk', answer(402, {}))).toEqual({ ok: false, reason: 'unpaid' })
    expect(await checkKey('https://w/', KEY, 'sk', false, answer(404, {}))).toEqual({ ok: false, reason: 'unknown' })
    expect(await checkKey('https://w/', KEY, 'sk', false, answer(200, { active: false }), 9)).toEqual({ ok: true, value: { key: KEY, active: false, plan: null, until: null, ends: false, checkedAt: 9 } })
    expect(await startCheckout('https://w/', 'month', 'sk', answer(503, {}))).toEqual({ ok: false, reason: 'off' })
  })

  it('the AI call carries the key and reports a missing subscription', async () => {
    let sent: { key?: string } = {}
    const f = (async (_u: string, init: RequestInit) => { sent = JSON.parse(String(init.body)); return new Response('{}', { status: 402 }) }) as unknown as typeof fetch
    const r = await askAi('https://w/cfo/ask', 'q', {} as AiContext, 'sk', f, 1000, KEY)
    expect(sent.key).toBe(KEY)
    expect(r).toEqual({ ok: false, reason: 'pay' })
  })
})
