import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import worker from '../src/index.js';
import { ebToken } from '../src/infra/enable-banking.js';
import { bankList, cleanStart, pickBalance, sessionView, txList, txView } from '../src/features/cfo-bank/domain.js';

const ORIGIN = 'https://staging.virtuse.com';
const pair = (type) => generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type, format: 'pem' } });
const P8 = pair('pkcs8');
const P1 = pair('pkcs1');

function mockKv() {
  const store = new Map();
  return { store, async get(k) { return store.has(k) ? store.get(k) : null; }, async put(k, v) { store.set(k, v); } };
}
const env = (extra = {}) => ({ RATE_LIMIT_KV: mockKv(), CFO_BANK_ENABLED: '1', EB_APP_ID: 'app-123', EB_PRIVATE_KEY: P8.privateKey, ...extra });
const req = (action, body, { origin = ORIGIN, ip = '1.2.3.4' } = {}) =>
  new Request(`https://w.example/cfo/bank/${action}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, 'User-Agent': 'TestUA' }, body: JSON.stringify(body) });

function withEb(fn, routes) {
  return async () => {
    const calls = [];
    const orig = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = new URL(String(url));
      const call = { method: init?.method, path: u.pathname, query: Object.fromEntries(u.searchParams), headers: init?.headers || {}, body: init?.body ? JSON.parse(init.body) : null };
      calls.push(call);
      const handler = routes[`${call.method} ${u.pathname}`] || routes[`${call.method} *`];
      const [status, body] = handler ? handler(call, calls) : [404, { error: 'NOT_FOUND' }];
      return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    };
    try { await fn(calls); } finally { globalThis.fetch = orig; }
  };
}

function verifyJwt(token, publicKey) {
  const [h, c, s] = token.split('.');
  const v = createVerify('RSA-SHA256');
  v.update(`${h}.${c}`);
  assert.ok(v.verify(publicKey, Buffer.from(s, 'base64url')), 'signature');
  return { head: JSON.parse(Buffer.from(h, 'base64url')), claims: JSON.parse(Buffer.from(c, 'base64url')) };
}

test('JWT: RS256, kid = app id, Enable Banking claims, 1 h life, PKCS#8 and PKCS#1 keys', async () => {
  for (const k of [P8, P1]) {
    const tok = await ebToken('app-123', k.privateKey, 1_800_000_000_000);
    const { head, claims } = verifyJwt(tok, k.publicKey);
    assert.deepEqual(head, { typ: 'JWT', alg: 'RS256', kid: 'app-123' });
    assert.equal(claims.iss, 'enablebanking.com');
    assert.equal(claims.aud, 'api.enablebanking.com');
    assert.equal(claims.exp - claims.iat, 3600);
  }
});

test('closed without the switch or the secrets, origin gate applies', withEb(async (calls) => {
  for (const e of [env({ CFO_BANK_ENABLED: '0' }), env({ EB_PRIVATE_KEY: '' }), env({ EB_APP_ID: '' })]) {
    const res = await worker.fetch(req('banks', { country: 'SK' }), e);
    assert.equal(res.status, 503);
  }
  const res = await worker.fetch(req('banks', { country: 'SK' }, { origin: 'https://evil.example' }), env());
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
}, {}));

test('banks: AIS list for a country, signed call, reduced fields', withEb(async (calls) => {
  const res = await worker.fetch(req('banks', { country: 'SK' }), env());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.banks.map((b) => b.name), ['Mock ASPSP', 'Oberbank']);
  assert.deepEqual(Object.keys(body.banks[0]).sort(), ['beta', 'country', 'max_consent_s', 'name', 'psu_types', 'sandbox']);
  assert.equal(calls[0].query.country, 'SK');
  assert.equal(calls[0].query.service, 'AIS');
  verifyJwt(calls[0].headers.Authorization.replace('Bearer ', ''), P8.publicKey);
  const bad = await worker.fetch(req('banks', { country: 'sk' }), env());
  assert.equal(bad.status, 400);
}, {
  'GET /aspsps': () => [200, { aspsps: [
    { name: 'Oberbank', country: 'SK', logo: 'x', psu_types: ['personal', 'business'], maximum_consent_validity: 15552000, auth_methods: [], beta: false },
    { name: 'Mock ASPSP', country: 'SK', logo: 'y', psu_types: ['personal'], maximum_consent_validity: 7776000, auth_methods: [], beta: false, sandbox: { users: [] } },
  ] }],
}));

test('start: fixed redirect URL, consent capped at 90 days, only an https URL comes back', withEb(async (calls) => {
  const now = Date.now();
  const res = await worker.fetch(req('start', { aspsp: { name: 'Mock ASPSP', country: 'SK' }, psu_type: 'personal', state: 'abcdefghijklmnop1234', max_consent_s: 15552000, lang: 'sk', redirect_url: 'https://evil.example/' }), env());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { url: 'https://auth.enablebanking.com/ais/start?sessionid=1' });
  const sent = calls[0].body;
  assert.equal(sent.redirect_url, 'https://staging.virtuse.com/cfo/');
  assert.equal(sent.psu_type, 'personal');
  assert.equal(sent.state, 'abcdefghijklmnop1234');
  const days = (Date.parse(sent.access.valid_until) - now) / 86400_000;
  assert.ok(days > 89.9 && days <= 90.01, String(days));
  for (const b of [{}, { aspsp: { name: 'X', country: 'SK' }, psu_type: 'personal', state: 'short' }, { aspsp: { name: 'X', country: 'SK' }, psu_type: 'robot', state: 'abcdefghijklmnop1234' }]) {
    assert.equal((await worker.fetch(req('start', b), env())).status, 400);
  }
}, { 'POST /auth': () => [200, { url: 'https://auth.enablebanking.com/ais/start?sessionid=1', authorization_id: '1' }] }));

test('session: returns ids, last 4 of the IBAN and names only', withEb(async () => {
  const res = await worker.fetch(req('session', { code: 'code-123456' }), env());
  const body = await res.json();
  assert.equal(body.session_id, '73100c65-aaaa-bbbb-cccc-000000000001');
  assert.deepEqual(body.accounts, [{ uid: 'acc-uid-0000-1', key: 'hash1', name: 'Bežný účet', iban_tail: '1234', currency: 'EUR' }]);
  assert.doesNotMatch(JSON.stringify(body), /SK31/);
}, { 'POST /sessions': (c) => [200, { session_id: '73100c65-aaaa-bbbb-cccc-000000000001', access: { valid_until: '2027-02-28T00:00:00Z' }, aspsp: { name: 'Mock ASPSP', country: 'SK' }, accounts: [{ uid: 'acc-uid-0000-1', identification_hash: 'hash1', account_id: { iban: 'SK31 1200 0000 1987 4263 1234' }, name: 'Bežný účet', currency: 'EUR', cash_account_type: 'CACC', postal_address: { town_name: 'Bratislava' } }] }] }));

test('data: balance + booked transactions over pages, PSU headers, expired session = 410', withEb(async (calls) => {
  const res = await worker.fetch(req('data', { session_id: '73100c65-aaaa-bbbb-cccc-000000000001', account: 'acc-uid-0000-1', date_from: '2026-09-01' }), env());
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.balance, { amount: 1520.5, currency: 'EUR', type: 'CLBD', date: '2026-11-29' });
  assert.equal(body.txs.length, 2);
  assert.deepEqual(body.txs[0], { date: '2026-11-02', amount: -42.1, currency: 'EUR', description: 'TESCO · Nákup' });
  assert.equal(body.pending, 1);
  const tx = calls.filter((c) => c.path.endsWith('/transactions'));
  assert.equal(tx.length, 2);
  assert.equal(tx[0].query.date_from, '2026-09-01');
  assert.equal(tx[1].query.continuation_key, 'next');
  assert.equal(calls[0].headers['Psu-Ip-Address'], '1.2.3.4');
  assert.equal(calls[0].headers['Psu-User-Agent'], 'TestUA');

  const gone = await worker.fetch(req('data', { session_id: '73100c65-aaaa-bbbb-cccc-000000000002', account: 'acc-uid-expired' }), env());
  assert.equal(gone.status, 410);
  assert.equal((await gone.json()).code, 'EXPIRED_SESSION');
}, {
  'GET /accounts/acc-uid-0000-1/balances': () => [200, { balances: [
    { name: 'Available', balance_amount: { currency: 'EUR', amount: '1600.00' }, balance_type: 'CLAV' },
    { name: 'Booked', balance_amount: { currency: 'EUR', amount: '1520.50' }, balance_type: 'CLBD', reference_date: '2026-11-29' },
  ] }],
  'GET /accounts/acc-uid-expired/balances': () => [401, { error: 'EXPIRED_SESSION' }],
  'GET /accounts/acc-uid-0000-1/transactions': (c) => (c.query.continuation_key
    ? [200, { transactions: [{ transaction_amount: { currency: 'EUR', amount: '2500.00' }, credit_debit_indicator: 'CRDT', status: 'BOOK', booking_date: '2026-10-28', debtor: { name: 'Zamestnávateľ' }, remittance_information: ['Mzda'] }], continuation_key: null }]
    : [200, { transactions: [
      { transaction_amount: { currency: 'EUR', amount: '42.10' }, credit_debit_indicator: 'DBIT', status: 'BOOK', booking_date: '2026-11-02', creditor: { name: 'TESCO' }, remittance_information: ['Nákup'], creditor_account: { iban: 'SK00' } },
      { transaction_amount: { currency: 'EUR', amount: '9.99' }, credit_debit_indicator: 'DBIT', status: 'PDNG', booking_date: '2026-11-29', creditor: { name: 'Netflix' } },
    ], continuation_key: 'next' }]),
}));

test('upstream errors carry only Enable Banking\'s code; per-IP limit', withEb(async () => {
  const res = await worker.fetch(req('session', { code: 'code-123456' }), env());
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: 'bank', code: 'WRONG_AUTHORIZATION_CODE' });
  const e = env({ CFO_BANK_PER_IP_DAY: '2' });
  const codes = [];
  for (let i = 0; i < 3; i++) codes.push((await worker.fetch(req('banks', { country: 'SK' }), e)).status);
  assert.deepEqual(codes, [200, 200, 429]);
}, { 'POST /sessions': () => [422, { error: 'WRONG_AUTHORIZATION_CODE', message: 'x' }], 'GET /aspsps': () => [200, { aspsps: [] }] }));

test('end closes the session; unknown action 404', withEb(async (calls) => {
  const res = await worker.fetch(req('end', { session_id: '73100c65-aaaa-bbbb-cccc-000000000001' }), env());
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls[0].method, 'DELETE');
  assert.equal((await worker.fetch(req('nope', {}), env())).status, 404);
}, { 'DELETE /sessions/73100c65-aaaa-bbbb-cccc-000000000001': () => [200, { message: 'OK' }] }));

test('domain helpers', () => {
  assert.equal(cleanStart({ aspsp: { name: 'A', country: 'SK' }, psu_type: 'business', state: 'abcdefghijklmnop' }).psuType, 'business');
  assert.deepEqual(bankList({ aspsps: [{ name: 'A' }] }), []);
  assert.equal(pickBalance({ balances: [] }), null);
  assert.equal(pickBalance({ balances: [{ balance_amount: { amount: '5', currency: 'EUR' }, balance_type: 'ZZZZ' }] }).amount, 5);
  assert.equal(sessionView({}), null);
  assert.equal(txView({ transaction_amount: { amount: 'x' } }), null);
  assert.equal(txView({ transaction_amount: { amount: '1', currency: 'EUR' }, credit_debit_indicator: 'CRDT', booking_date: 'bad' }), null);
  assert.equal(txView({ transaction_amount: { amount: '30', currency: 'EUR' }, credit_debit_indicator: 'DBIT', booking_date: '2026-11-27', creditor: { name: 'Fdb Kvickly  Dalum' }, remittance_information: ['Fdb Kvickly Dalum'] }).description, 'Fdb Kvickly Dalum');
  assert.equal(sessionView({ session_id: 's', accounts: [{ uid: 'u', name: 'Ida Jensen', details: 'Danske Konto        ' }] }).accounts[0].name, 'Danske Konto');
  assert.deepEqual(txList([{ transactions: [{ transaction_amount: { amount: '3', currency: 'EUR' }, credit_debit_indicator: 'CRDT', value_date: '2026-01-02' }] }]).txs, [{ date: '2026-01-02', amount: 3, currency: 'EUR', description: '' }]);
});
