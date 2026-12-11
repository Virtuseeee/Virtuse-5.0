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
  assert.equal(txView({ amount: '-496.00', date: '2026-11-03', description: 'Zalando Payments GmbH\\ \\Berlin\\' }).description, 'Zalando Payments GmbH Berlin');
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

// ---- /cfo/bank/* with CFO_BANK_PROVIDER = "igdrasil" ----
import worker from '../src/index.js';
import { makeKey } from '../src/features/cfo-sub/domain.js';
import { companyRef } from '../src/features/cfo-bank/igdrasil-handler.js';

const KEY_SECRET = 'test-key-secret';
const ORIGIN = 'https://staging.virtuse.com';
const CONN = FX.connection.id;
const ACC = FX.accounts.data.find((a) => a.iban).id;
const kv = () => { const m = new Map(); return { async get(k) { return m.has(k) ? m.get(k) : null; }, async put(k, v) { m.set(k, v); } }; };
const igEnv = (extra = {}) => ({ RATE_LIMIT_KV: kv(), CFO_BANK_ENABLED: '1', CFO_BANK_PROVIDER: 'igdrasil', IGD_CLIENT_ID: 'igd_app_x', IGD_CLIENT_SECRET: 's3cret', CFO_KEY_SECRET: KEY_SECRET, ...extra });
const bankReq = (action, body) => new Request(`https://w.example/cfo/bank/${action}`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4' }, body: JSON.stringify(body) });

function withIgd(fn, routes) {
  return async () => {
    _resetTokenCache();
    const { calls, fetchImpl } = mockFetch({ 'POST /oauth/token': TOKEN(), 'POST /external/companies': () => [200, FX.company], ...routes });
    const orig = globalThis.fetch;
    globalThis.fetch = fetchImpl;
    try { await fn(calls, await makeKey(KEY_SECRET, 'sub_1TestSub123')); } finally { globalThis.fetch = orig; }
  };
}
const P = `/external/companies/${COMPANY}`;

test('igdrasil: closed without its secrets; Enable Banking secrets are not needed', withIgd(async (calls, key) => {
  for (const e of [igEnv({ IGD_CLIENT_SECRET: '' }), igEnv({ IGD_CLIENT_ID: '' }), igEnv({ CFO_KEY_SECRET: '' }), igEnv({ CFO_BANK_ENABLED: '0' })]) {
    assert.equal((await worker.fetch(bankReq('start', { key }), e)).status, 503);
  }
  assert.equal(calls.length, 0);
  const res = await worker.fetch(bankReq('banks', { country: 'SK', key }), igEnv());
  assert.deepEqual(await res.json(), { banks: [], hosted: true });
}, {}));

test('igdrasil: a key is required, company ref is an HMAC of the subscription id', withIgd(async (calls, key) => {
  assert.equal((await worker.fetch(bankReq('start', {}), igEnv())).status, 402);
  assert.equal((await worker.fetch(bankReq('start', { key: key.slice(0, -1) + 'x' }), igEnv())).status, 402);
  assert.equal(calls.length, 0);
  const res = await worker.fetch(bankReq('start', { key }), igEnv());
  assert.equal(res.status, 200);
  const co = calls.find((c) => c.path === '/external/companies');
  const sent = JSON.parse(co.body);
  assert.equal(sent.external_ref, await companyRef(KEY_SECRET, 'sub_1TestSub123'));
  assert.match(sent.external_ref, /^vcfo-[a-f0-9]{32}$/);
  assert.ok(!co.body.includes('1TestSub123'));
}, { [`POST ${P}/bank-connections`]: () => [201, FX.link] }));

test('igdrasil start: personal link to the fixed return URL, optional bank', withIgd(async (calls, key) => {
  const res = await worker.fetch(bankReq('start', { key, redirect_url: 'https://evil.example/' }), igEnv());
  assert.deepEqual(await res.json(), { url: FX.link.url, connection_id: FX.link.id });
  const link = calls.find((c) => c.path.endsWith('/bank-connections'));
  assert.deepEqual(JSON.parse(link.body), { return_url: 'https://staging.virtuse.com/cfo/', psu_type: 'personal', accounts: 'ask', times_per_day: 4 });
  await worker.fetch(bankReq('start', { key, aspsp: { name: 'Mock ASPSP', country: 'SK' } }), igEnv());
  const second = calls.filter((c) => c.path.endsWith('/bank-connections'))[1];
  assert.deepEqual(JSON.parse(second.body).bank, { name: 'Mock ASPSP', country: 'SK' });
  assert.equal((await worker.fetch(bankReq('start', { key, aspsp: { name: 'X', country: 'sk' } }), igEnv())).status, 400);
}, { [`POST ${P}/bank-connections`]: () => [201, FX.link] }));

test('igdrasil session: connected -> accounts; unfinished -> 409; unknown -> 410', withIgd(async (calls, key) => {
  const res = await worker.fetch(bankReq('session', { key, connection_id: CONN }), igEnv());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.session_id, CONN);
  assert.equal(body.valid_until, '2027-06-09T11:05:20.000000Z');
  assert.deepEqual(body.aspsp, { name: 'Mock ASPSP', country: 'SK' });
  assert.equal(body.accounts.length, 2);
  assert.doesNotMatch(JSON.stringify(body), /DK0550517826136334|Ida Jensen|Oliver Virtanen/);
  const open = await worker.fetch(bankReq('session', { key, connection_id: FX.link.id.replace(/.$/, '0') }), igEnv());
  assert.equal(open.status, 409);
  const gone = await worker.fetch(bankReq('session', { key, connection_id: '00000000-0000-4000-8000-000000000000' }), igEnv());
  assert.equal(gone.status, 410);
  assert.equal((await worker.fetch(bankReq('session', { key, connection_id: 'x' }), igEnv())).status, 400);
}, {
  [`GET ${P}/bank-connections/${CONN}`]: () => [200, FX.connection],
  [`GET ${P}/bank-connections/${FX.link.id.replace(/.$/, '0')}`]: () => [200, { ...FX.link, status: 'failed', failure_code: 'bank_step_cancelled' }],
  [`GET ${P}/bank-accounts`]: () => [200, FX.accounts],
}));

test('igdrasil data: balance, booked rows over pages, pending count, revoked feed -> 410', withIgd(async (calls, key) => {
  const res = await worker.fetch(bankReq('data', { key, account: ACC, date_from: '2025-11-01' }), igEnv());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.balance, { amount: 13066.2, currency: 'EUR', type: 'booked', date: '2026-11-28' });
  assert.equal(body.txs.length, FX.transactions.data.length + 1);
  assert.equal(body.more, false);
  assert.equal(body.pending, 1);
  const tx = calls.filter((c) => c.path.endsWith('/bank-transactions'));
  assert.equal(tx.length, 2);
  assert.equal(tx[0].query.from_date, '2025-11-01');
  assert.equal(tx[1].query.starting_after, FX.transactions.next_cursor);
  const rev = await worker.fetch(bankReq('data', { key, account: '00000000-0000-4000-8000-00000000000a' }), igEnv());
  assert.equal(rev.status, 410);
  assert.equal((await rev.json()).code, 'feed_revoked');
}, {
  [`GET ${P}/bank-accounts/${ACC}`]: () => [200, { ...FX.accounts.data.find((a) => a.id === ACC), balance: { amount: '13066.20', currency: 'EUR', date: '2026-11-28' } }],
  [`GET ${P}/bank-accounts/00000000-0000-4000-8000-00000000000a`]: () => [200, { ...FX.accounts.data[0], id: '00000000-0000-4000-8000-00000000000a', feed: { status: 'revoked' } }],
  [`GET ${P}/bank-transactions`]: (c) => (c.query.starting_after
    ? [200, { object: 'list', data: [{ date: '2025-12-20', amount: '-5.00', currency: 'EUR', description: 'Kaffe' }], has_more: false, next_cursor: null }]
    : [200, FX.transactions]),
  [`GET ${P}/bank-transactions/pending`]: () => [200, { object: 'list', data: [{ id: 'p1' }] }],
}));

test('igdrasil end: revokes the connection; erase deletes the company without ending first; works for a lapsed key', withIgd(async (calls, key) => {
  const res = await worker.fetch(bankReq('end', { key, session_id: CONN }), igEnv({ CFO_PAID: '1', CFO_SUB_ENABLED: '1' }));
  assert.deepEqual(await res.json(), { ok: true });
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === `${P}/bank-connections/${CONN}`));
  assert.ok(!calls.some((c) => c.method === 'DELETE' && c.path === P));
  calls.length = 0;
  const er = await worker.fetch(bankReq('end', { key, session_id: CONN, erase: true }), igEnv());
  assert.deepEqual(await er.json(), { ok: true, erased: true });
  assert.ok(calls.some((c) => c.method === 'DELETE' && c.path === P));
  assert.ok(!calls.some((c) => c.method === 'DELETE' && c.path.includes('/bank-connections/')));
}, {
  [`DELETE ${P}/bank-connections/${CONN}`]: () => [200, FX.connection],
  [`DELETE ${P}`]: () => [200, { object: 'company', id: COMPANY, deleted: true }],
}));

test('igdrasil erase: one retry after a 409; if it still fails, the feed is stopped and ok is false', async () => {
  for (const [answers, want] of [[[409, 200], { ok: true, erased: true }], [[409, 409], { ok: false, erased: false, code: 'integrations_retiring' }]]) {
    _resetTokenCache();
    let n = 0;
    const { calls, fetchImpl } = mockFetch({
      'POST /oauth/token': TOKEN(),
      'POST /external/companies': () => [200, FX.company],
      [`DELETE ${P}`]: () => (answers[n++] === 200 ? [200, { deleted: true }] : [409, { error: { code: 'integrations_retiring' } }]),
      [`DELETE ${P}/bank-connections/${CONN}`]: () => [200, FX.connection],
    });
    const orig = globalThis.fetch;
    globalThis.fetch = fetchImpl;
    try {
      const key = await makeKey(KEY_SECRET, 'sub_1TestSub123');
      const { handleIgdrasil } = await import('../src/features/cfo-bank/igdrasil-handler.js');
      const ctx = { env: igEnv(), origin: ORIGIN, now: NOW, fetch: fetchImpl, sleep: async () => {} };
      const res = await handleIgdrasil(ctx, 'end', { key, session_id: CONN, erase: true });
      assert.deepEqual(await res.json(), want);
      assert.equal(calls.filter((c) => c.method === 'DELETE' && c.path === P).length, 2);
      assert.equal(calls.some((c) => c.path.includes('/bank-connections/')), want.ok === false);
    } finally { globalThis.fetch = orig; }
  }
});

test('igdrasil: token failure -> 502 AUTH, no secret in the answer', async () => {
  _resetTokenCache();
  const { fetchImpl } = mockFetch({ 'POST /oauth/token': () => [401, { error: { code: 'invalid_client' } }] });
  const orig = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    const key = await makeKey(KEY_SECRET, 'sub_1TestSub123');
    const res = await worker.fetch(bankReq('start', { key }), igEnv());
    assert.equal(res.status, 502);
    const text = await res.text();
    assert.match(text, /AUTH/);
    assert.doesNotMatch(text, /s3cret/);
  } finally { globalThis.fetch = orig; }
});
