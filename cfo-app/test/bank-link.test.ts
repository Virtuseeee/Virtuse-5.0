import { describe, expect, it } from 'vitest'
import { accountData, bankEndpoint, endSession, isEur, listBanks, mergeBanks, needsResync, openConnection, readReturn, startHosted, takePending, toBankAccount, type AccountData, type SessionInfo } from '../src/core/bank-link'

const session: SessionInfo = {
  session_id: 'sess-0001-aaaa',
  valid_until: '2027-02-28T00:00:00Z',
  aspsp: { name: 'Mock ASPSP', country: 'SK' },
  accounts: [{ uid: 'acc-uid-1', key: 'hash1', name: 'Bežný účet', iban_tail: '1234', currency: 'EUR' }],
}
const data: AccountData = {
  balance: { amount: 1520.5, currency: 'EUR', type: 'CLBD', date: '2026-11-29' },
  txs: [
    { date: '2026-11-02', amount: -42.1, currency: 'EUR', description: 'TESCO · Nákup' },
    { date: '2026-10-28', amount: 2500, currency: 'EUR', description: 'Zamestnávateľ · Mzda' },
    { date: '2026-10-30', amount: -10, currency: 'USD', description: 'Something in USD' },
  ],
  pending: 0,
  more: false,
  date_from: '2026-09-01',
}

const fakeFetch = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

describe('bank link', () => {
  it('staging talks to the staging Worker; closed without the switch', () => {
    expect(bankEndpoint('staging.virtuse.com', true)).toMatch(/staging\.virtuse-ai\.workers\.dev\/cfo\/bank\/$/)
    expect(bankEndpoint('staging.virtuse.com')).toBeNull()
    expect(bankEndpoint('localhost', true)).toBeNull()
  })

  it('reads the redirect back from the bank', () => {
    expect(readReturn('?code=abc&state=s1')).toEqual({ provider: 'enablebanking', code: 'abc', state: 's1', error: null })
    expect(readReturn('?error=access_denied&state=s1')?.error).toBe('access_denied')
    expect(readReturn('?foo=1')).toBeNull()
    expect(readReturn('?code=abc')).toBeNull()
  })

  it('accepts only the matching, recent state, once', () => {
    const mem = new Map<string, string>()
    const store = { getItem: (k: string) => mem.get(k) ?? null, removeItem: (k: string) => void mem.delete(k), setItem: (k: string, v: string) => void mem.set(k, v) }
    store.setItem('vcfo-bank-auth', JSON.stringify({ state: 'good', bank: 'Mock ASPSP', country: 'SK', at: 1000 }))
    expect(takePending('bad', 2000, store)).toBeNull()
    store.setItem('vcfo-bank-auth', JSON.stringify({ state: 'good', bank: 'Mock ASPSP', country: 'SK', at: 1000 }))
    expect(takePending('good', 1000 + 31 * 60_000, store)).toBeNull()
    store.setItem('vcfo-bank-auth', JSON.stringify({ state: 'good', bank: 'Mock ASPSP', country: 'SK', at: 1000 }))
    expect(takePending('good', 2000, store)?.bank).toBe('Mock ASPSP')
    expect(takePending('good', 2000, store)).toBeNull()
  })

  it('turns bank data into a BankAccount: EUR only, categories, balance, link', () => {
    const acc = toBankAccount(session, session.accounts[0], data)
    expect(acc.id).toBe('eb:hash1')
    expect(acc.name).toBe('Mock ASPSP · Bežný účet')
    expect(acc.balanceEur).toBe(1520.5)
    expect(acc.txs.map((t) => t.date)).toEqual(['2026-10-28', '2026-11-02'])
    expect(acc.txs.find((t) => t.amountEur === -42.1)?.category).toBe('groceries')
    expect(acc.txs.find((t) => t.amountEur === 2500)?.category).toBe('income')
    expect(acc.link).toMatchObject({ provider: 'enablebanking', sessionId: 'sess-0001-aaaa', accountUid: 'acc-uid-1', bank: 'Mock ASPSP' })
    expect(JSON.stringify(acc)).not.toMatch(/SK31/)
  })

  it('a refresh keeps older transactions and replaces the fetched window', () => {
    const first = toBankAccount(session, session.accounts[0], { ...data, txs: [{ date: '2026-08-15', amount: -5, currency: 'EUR', description: 'old' }, { date: '2026-09-10', amount: -7, currency: 'EUR', description: 'will be replaced' }], date_from: '2026-08-01' })
    const next = toBankAccount(session, session.accounts[0], data, first)
    expect(next.txs.map((t) => t.description)).toEqual(['old', 'Zamestnávateľ · Mzda', 'TESCO · Nákup'])
    expect(mergeBanks([first, { id: 'csv', name: 'CSV', txs: [] }], [next]).map((a) => a.id)).toEqual(['csv', 'eb:hash1'])
  })

  it('maps Worker answers to reasons', async () => {
    expect(await listBanks('https://w/', 'SK', fakeFetch(503, { error: 'closed' }))).toEqual({ ok: false, reason: 'off' })
    expect(await listBanks('https://w/', 'SK', fakeFetch(429, { error: 'limit' }))).toEqual({ ok: false, reason: 'limit' })
    expect(await accountData('https://w/', 's', 'a', undefined, fakeFetch(410, { error: 'bank', code: 'EXPIRED_SESSION' }))).toEqual({ ok: false, reason: 'expired', code: 'EXPIRED_SESSION' })
    expect(await listBanks('https://w/', 'SK', fakeFetch(502, { error: 'bank', code: 'X' }))).toEqual({ ok: false, reason: 'error', code: 'X' })
    const ok = await listBanks('https://w/', 'SK', fakeFetch(200, { banks: [] }))
    expect(ok).toEqual({ ok: true, value: { banks: [] } })
    expect(isEur({ uid: 'u', key: 'k', name: '', iban_tail: null, currency: 'CZK' })).toBe(false)
  })

  it('Igdrasil: return with connection_id, status other than connected is an error', () => {
    const id = '8F34E95D-CF4E-48C5-A785-97076C5937D6'
    expect(readReturn(`?connection_id=${id}&status=connected`)).toEqual({ provider: 'igdrasil', code: null, state: id.toLowerCase(), error: null })
    expect(readReturn(`?connection_id=${id}&status=failed`)?.error).toBe('failed')
    expect(readReturn(`?connection_id=${id}`)?.error).toBe('failed')
    expect(readReturn('?connection_id=../x&status=connected')).toBeNull()
  })

  it('Igdrasil: hosted start, session by connection id, erase on end', async () => {
    const seen: { url: string; body: Record<string, unknown> }[] = []
    const rec = (status: number, body: unknown) => (async (url: string, init: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init.body)) })
      return new Response(JSON.stringify(body), { status })
    }) as unknown as typeof fetch
    const hosted = await listBanks('https://w/cfo/bank/', 'SK', rec(200, { banks: [], hosted: true }))
    expect(hosted.ok && hosted.value.hosted).toBe(true)
    const st = await startHosted('https://w/cfo/bank/', 'sk', rec(200, { url: 'https://connect.igdrasil.se/bank-connect/x', connection_id: 'c1' }))
    expect(st.ok && st.value.connection_id).toBe('c1')
    expect(seen[1].body).toMatchObject({ lang: 'sk' })
    expect(seen[1].body.aspsp).toBeUndefined()
    await openConnection('https://w/cfo/bank/', 'c1', rec(200, session))
    expect(seen[2]).toMatchObject({ url: 'https://w/cfo/bank/session', body: { connection_id: 'c1' } })
    await endSession('https://w/cfo/bank/', 'c1', rec(200, { ok: true }), true)
    expect(seen[3].body).toMatchObject({ session_id: 'c1', erase: true })
    await endSession('https://w/cfo/bank/', 'c1', rec(200, { ok: true }))
    expect(seen[4].body.erase).toBeUndefined()
  })

  it('Igdrasil: account id and link carry the provider; resync only before the first fetch', () => {
    const acc = { ...session.accounts[0], synced_at: null }
    const ig = toBankAccount(session, acc, data, undefined, 'igdrasil')
    expect(ig.id).toBe('ig:hash1')
    expect(ig.link?.provider).toBe('igdrasil')
    // A refresh keeps the provider of the stored account.
    expect(toBankAccount(session, acc, data, ig).link?.provider).toBe('igdrasil')
    expect(toBankAccount(session, acc, data).id).toBe('eb:hash1')
    const empty = { ...data, balance: null }
    expect(needsResync(acc, empty)).toBe(true)
    expect(needsResync({ ...acc, synced_at: '2026-12-11T11:22:21Z' }, empty)).toBe(false)
    expect(needsResync(acc, data)).toBe(false)
  })
})
