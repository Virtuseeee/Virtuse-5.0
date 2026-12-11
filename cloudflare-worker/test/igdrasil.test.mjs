import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createIgdrasil, IGD_API, _resetTokenCache } from '../src/infra/igdrasil.js';
import { accountList, accountView, balanceView, cleanUuid, connectionView, igError, nextCursor, txList, txView } from '../src/features/cfo-bank/igdrasil-domain.js';

// Real answers from the Igdrasil sandbox (Mock ASPSP, fake data), 11 Dec 2026.
const FX = JSON.parse(readFileSync(new URL('./fixtures/igdrasil/sandbox-2026-12-11.json', import.meta.url)));
const COMPANY = FX.company.id;
const NOW = 1_800_000_000_000;

function mockFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    const call = { method: init.method || 'GET', path: u.pathname.replace('/api/v1', ''), query: Object.fromEntries(u.searchParams), headers: init.headers || {}, body: init.body };
    calls.push(call);
    const h = routes[`${call.method} ${call.path}`] || routes[`${call.method} *`];
    const [status, body] = h ? h(call, calls) : [404, { error: { type: 'not_found', code: 'not_found', message: 'x' } }];
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  return { calls, fetchImpl };
}

const TOKEN = (n = 1) => () => [200, { access_token: `tok-${n}`, token_type: 'Bearer', expires_in: 900, refresh_token: 'r', scope: 'bank:read bank:connect' }];

test('token: client_credentials with HTTP Basic, cached in memory until 60 s before expiry', async () => {
  _resetTokenCache();
  const { calls, fetchImpl } = mockFetch({ 'POST /oauth/token': TOKEN(), 'GET *': () => [200, { object: 'list', data: [] }] });
  const igd = createIgdrasil({ clientId: 'igd_app_x', clientSecret: 's3cret', fetchImpl, now: NOW });
  await igd.listAccounts(COMPANY);
  await igd.listAccounts(COMPANY);
  const tok = calls.filter((c) => c.path === '/oauth/token');
  assert.equal(tok.length, 1);
  assert.equal(tok[0].headers.Authorization, 'Basic ' + Buffer.from('igd_app_x:s3cret').toString('base64'));
  assert.equal(tok[0].body, 'grant_type=client_credentials');
  assert.equal(calls[1].headers.Authorization, 'Bearer tok-1');
  // 841 s later the cached token is past its margin: a new one is fetched.
  const later = createIgdrasil({ clientId: 'igd_app_x', clientSecret: 's3cret', fetchImpl, now: NOW + 841_000 });
  await later.listAccounts(COMPANY);
  assert.equal(calls.filter((c) => c.path === '/oauth/token').length, 2);
});

test('token failure throws a named error without the secret in it', async () => {
  _resetTokenCache();
  const { fetchImpl } = mockFetch({ 'POST /oauth/token': () => [401, { error: { code: 'invalid_client' } }] });
  const igd = createIgdrasil({ clientId: 'igd_app_x', clientSecret: 's3cret', fetchImpl, now: NOW });
  await assert.rejects(igd.listAccounts(COMPANY), (e) => e.name === 'IgdrasilAuthError' && e.status === 401 && !String(e.message).includes('s3cret'));
});

test('a 401 on a call gets one retry with a fresh token', async () => {
  _resetTokenCache();
  let n = 0;
  const { calls, fetchImpl } = mockFetch({
    'POST /oauth/token': () => [200, { access_token: `tok-${++n}`, token_type: 'Bearer', expires_in: 900, refresh_token: 'r', scope: '' }],
    'GET *': (c) => (c.headers.Authorization === 'Bearer tok-1' ? [401, { error: { code: 'token_expired' } }] : [200, FX.accounts]),
  });
  const igd = createIgdrasil({ clientId: 'a', clientSecret: 'b', fetchImpl, now: NOW });
  const res = await igd.listAccounts(COMPANY);
  assert.equal(res.ok, true);
  assert.equal(calls.filter((c) => c.method === 'GET').length, 2);
});

test('writes: Idempotency-Key on every POST, personal link body, query without empty values', async () => {
  _resetTokenCache();
  let id = 0;
  const { calls, fetchImpl } = mockFetch({
    'POST /oauth/token': TOKEN(),
    'POST /external/companies': () => [201, FX.company],
    [`POST /external/companies/${COMPANY}/bank-connections`]: () => [201, FX.link],
    [`GET /external/companies/${COMPANY}/bank-transactions`]: () => [200, FX.transactions],
  });
  const igd = createIgdrasil({ clientId: 'a', clientSecret: 'b', fetchImpl, now: NOW, newId: () => `k${++id}` });
  await igd.ensureCompany('vcfo-abc');
  await igd.createLink(COMPANY, { returnUrl: 'https://staging.virtuse.com/cfo/' });
  await igd.listTransactions(COMPANY, { accountId: 'acc-1', fromDate: '2026-09-01' });
  const [co, link, tx] = calls.filter((c) => c.path !== '/oauth/token');
  assert.equal(co.headers['Idempotency-Key'], 'k1');
  assert.deepEqual(JSON.parse(co.body), { external_ref: 'vcfo-abc', name: 'Virtuse CFO user' });
  assert.equal(link.headers['Idempotency-Key'], 'k2');
  assert.deepEqual(JSON.parse(link.body), { return_url: 'https://staging.virtuse.com/cfo/', psu_type: 'personal', accounts: 'ask', times_per_day: 4 });
  assert.equal(tx.headers['Idempotency-Key'], undefined);
  assert.deepEqual(tx.query, { bank_account_id: 'acc-1', from_date: '2026-09-01', limit: '100' });
});

test('connectionView: the sandbox session after the bank step', () => {
  assert.deepEqual(connectionView(FX.connection), {
    connection_id: 'be82b968-7332-434d-90d9-b2b1e6d54dcb',
    status: 'connected',
    failure: null,
    bank: { name: 'Mock ASPSP', country: 'SK' },
    active: true,
    valid_until: '2027-06-09T11:05:20.000000Z',
  });
  assert.equal(connectionView(FX.link).active, false);
  assert.equal(connectionView(null), null);
});

test('accountList: names without the ••tail, IBAN tail, currency', () => {
  const list = accountList(FX.accounts);
  assert.equal(list.length, 2);
  const ida = list.find((a) => a.iban_tail === '6334');
  assert.equal(ida.name, 'Transaction account');
  assert.equal(ida.currency, 'EUR');
  assert.equal(ida.bank, 'Mock ASPSP');
  const oliver = list.find((a) => a.iban_tail === null);
  assert.equal(oliver.name, 'Transaction account');
  assert.equal(accountView({}), null);
});

test('balanceView: booked first, then available, null before the first sync', () => {
  const acc = FX.accounts.data[0];
  assert.equal(balanceView({ ...acc, balance: null, available_balance: null }), null);
  const synced = { ...acc, balance: { amount: '13066.20', available: '13066.20', currency: 'EUR', date: '2026-11-28' }, available_balance: { amount: '13000.00', currency: 'EUR', date: '2026-11-28' } };
  assert.deepEqual(balanceView(synced), { amount: 13066.2, currency: 'EUR', type: 'booked', date: '2026-11-28' });
  assert.deepEqual(balanceView({ ...synced, balance: null }), { amount: 13000, currency: 'EUR', type: 'available', date: '2026-11-28' });
});

test('txView / txList: signed amounts, counterparty + first line, no repeats', () => {
  const { txs, more } = txList([FX.transactions]);
  assert.equal(txs.length, FX.transactions.data.length);
  assert.equal(more, true);
  for (const t of txs) {
    assert.match(t.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof t.amount, 'number');
    assert.ok(!t.description.includes('\n'));
  }
  const salary = txs.find((t) => t.amount === 18350);
  assert.equal(salary.description, 'AXB LTD A/S · Løn September');
  const shop = txs.find((t) => t.amount === -12.95);
  assert.equal(shop.description, 'Kvickly Middelfart ))))');
  assert.equal(txs.find((t) => t.amount === -112).description, 'Til Mad');
  assert.equal(txView({ amount: 'x', date: '2026-01-01' }), null);
  assert.equal(txView({ amount: '1.00', date: '01.01.2026' }), null);
  assert.equal(nextCursor(FX.transactions), FX.transactions.next_cursor);
  assert.equal(nextCursor({ has_more: false, next_cursor: 'x' }), null);
});

test('helpers: uuid check, error code without bank data', () => {
  assert.equal(cleanUuid('BE82B968-7332-434D-90D9-B2B1E6D54DCB'), 'be82b968-7332-434d-90d9-b2b1e6d54dcb');
  assert.equal(cleanUuid('../x'), null);
  assert.equal(igError({ status: 409, body: { error: { type: 'conflict', code: 'plan_limit', message: 'Oliver Virtanen …' } } }), 'plan_limit');
  assert.equal(igError({ status: 502, body: 'oops' }), 'HTTP_502');
  assert.equal(IGD_API, 'https://accounting.igdrasil.se/api/v1');
});
