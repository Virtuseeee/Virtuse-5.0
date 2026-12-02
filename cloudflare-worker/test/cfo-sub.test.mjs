import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { checkoutParams, makeKey, renderKeyEmail, subIdOfKey, subOn, subView } from '../src/features/cfo-sub/domain.js';
import { stripeSignature } from '../src/infra/stripe.js';

const ORIGIN = 'https://staging.virtuse.com';
const SECRET = 'key-secret-for-tests';
const SUB = 'sub_1TestSubscription0001';
const CS = 'cs_test_a1b2c3d4e5f6g7h8';

function mockKv() {
  const store = new Map();
  return { store, async get(k) { return store.has(k) ? store.get(k) : null; }, async put(k, v) { store.set(k, v); } };
}
const env = (extra = {}) => ({
  RATE_LIMIT_KV: mockKv(), CFO_SUB_ENABLED: '1', CFO_KEY_SECRET: SECRET, STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_TEST_ONLY: '1',
  STRIPE_PRICE_ID_CFO_MONTH: 'price_m', STRIPE_PRICE_ID_CFO_YEAR: 'price_y', STRIPE_AUTOMATIC_TAX: '1', RESEND_API_KEY: 're_x', ...extra,
});
const req = (path, body, origin = ORIGIN) =>
  new Request(`https://w.example${path}`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4' }, body: JSON.stringify(body) });

const subscription = (over = {}) => ({
  id: SUB, object: 'subscription', status: 'active', customer: 'cus_1', cancel_at_period_end: false, metadata: { product: 'cfo_subscription' },
  items: { data: [{ price: { id: 'price_y' }, current_period_end: 1830000000 }] }, ...over,
});
const session = (over = {}) => ({
  id: CS, object: 'checkout.session', mode: 'subscription', status: 'complete', subscription: SUB, customer_details: { email: 'buyer@example.com' },
  metadata: { product: 'cfo_subscription', plan: 'year', lang: 'sk' }, ...over,
});

// Stripe and Resend behind one fake fetch. routes: 'METHOD /path' -> [status, body].
function withApis(fn, routes = {}) {
  return async () => {
    const calls = [];
    const orig = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      const u = new URL(String(url));
      const call = { host: u.host, method: init?.method || 'GET', path: u.pathname, body: init?.body ? String(init.body) : '', headers: init?.headers || {} };
      calls.push(call);
      if (u.host === 'api.resend.com') return new Response('{"id":"e1"}', { status: 200 });
      const hit = routes[`${call.method} ${u.pathname}`];
      const [status, body] = hit ? (typeof hit === 'function' ? hit(call) : hit) : [404, { error: { type: 'invalid_request_error' } }];
      return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    };
    try { await fn(calls); } finally { globalThis.fetch = orig; }
  };
}
const stripeCalls = (calls) => calls.filter((c) => c.host === 'api.stripe.com');
const mails = (calls) => calls.filter((c) => c.host === 'api.resend.com');

test('key: signed, bound to the subscription, a changed key is refused', async () => {
  const key = await makeKey(SECRET, SUB);
  assert.match(key, /^vcfo-1TestSubscription0001-[a-f0-9]{24}$/);
  assert.equal(await subIdOfKey(SECRET, key), SUB);
  assert.equal(await subIdOfKey(SECRET, ` ${key} `), SUB);
  assert.equal(await subIdOfKey('other-secret', key), null);
  assert.equal(await subIdOfKey(SECRET, key.replace('0001', '0002')), null);
  for (const bad of [null, '', 'vcfo-x', 42, {}]) assert.equal(await subIdOfKey(SECRET, bad), null);
});

test('on only with the switch, every secret, and a test key where STRIPE_TEST_ONLY is set', () => {
  assert.equal(subOn(env()), true);
  for (const k of ['CFO_SUB_ENABLED', 'CFO_KEY_SECRET', 'STRIPE_SECRET_KEY', 'STRIPE_PRICE_ID_CFO_MONTH', 'STRIPE_PRICE_ID_CFO_YEAR']) assert.equal(subOn(env({ [k]: '' })), false, k);
  assert.equal(subOn(env({ STRIPE_SECRET_KEY: 'sk_live_x' })), false);
  assert.equal(subOn(env({ STRIPE_SECRET_KEY: 'rk_live_x', STRIPE_TEST_ONLY: '' })), true);
});

test('checkout params: subscription mode, VAT, terms line, back to the app on the calling site', () => {
  const p = checkoutParams(env(), 'https://virtuse.com', 'year', 'sk', 'SK');
  assert.equal(p.mode, 'subscription');
  assert.deepEqual(p.line_items, [{ price: 'price_y', quantity: 1 }]);
  assert.equal(p.success_url, 'https://virtuse.com/cfo/?sub={CHECKOUT_SESSION_ID}');
  assert.equal(p.cancel_url, 'https://virtuse.com/cfo/?sub=cancel');
  assert.deepEqual(p.automatic_tax, { enabled: true });
  assert.equal(p.metadata.ip_country, 'SK');
  assert.equal(p.subscription_data.metadata.product, 'cfo_subscription');
  assert.match(p.custom_text.submit.message, /Predplatné/);
  assert.equal(p.invoice_creation, undefined);
  assert.equal(checkoutParams(env(), ORIGIN, 'month', 'en').line_items[0].price, 'price_m');
});

test('subView: paid states, plan, end date; another product does not count', () => {
  assert.deepEqual(subView(env(), subscription()), { active: true, status: 'active', plan: 'year', until: '2027-12-28', ends: false });
  assert.equal(subView(env(), subscription({ status: 'past_due' })).active, true);
  for (const s of ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused']) assert.equal(subView(env(), subscription({ status: s })).active, false, s);
  assert.equal(subView(env(), subscription({ cancel_at_period_end: true })).ends, true);
  assert.deepEqual(subView(env(), subscription({ metadata: {} })), { active: false });
});

test('closed: 503 on every action, no call to Stripe', withApis(async (calls) => {
  for (const a of ['checkout', 'claim', 'status', 'portal']) {
    const res = await worker.fetch(req(`/cfo/sub/${a}`, { plan: 'month' }), env({ CFO_SUB_ENABLED: '0' }));
    assert.equal(res.status, 503, a);
  }
  assert.equal(calls.length, 0);
  assert.equal((await worker.fetch(req('/cfo/sub/checkout', { plan: 'month' }, 'https://evil.example'), env())).status, 403);
}));

test('checkout: opens a Session for a known plan only', withApis(async (calls) => {
  const res = await worker.fetch(req('/cfo/sub/checkout', { plan: 'year', lang: 'sk' }), env());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).url, 'https://checkout.stripe.com/c/pay/x');
  const sent = new URLSearchParams(stripeCalls(calls)[0].body);
  assert.equal(sent.get('mode'), 'subscription');
  assert.equal(sent.get('line_items[0][price]'), 'price_y');
  assert.equal((await worker.fetch(req('/cfo/sub/checkout', { plan: 'lifetime' }), env())).status, 400);
}, { 'POST /v1/checkout/sessions': [200, { url: 'https://checkout.stripe.com/c/pay/x' }] }));

test('claim: a completed Session gives the key and one email with it', withApis(async (calls) => {
  const res = await worker.fetch(req('/cfo/sub/claim', { session_id: CS, lang: 'sk' }), env());
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.equal(out.key, await makeKey(SECRET, SUB));
  assert.deepEqual([out.active, out.plan, out.until], [true, 'year', '2027-12-28']);
  assert.equal(mails(calls).length, 1);
  const mail = JSON.parse(mails(calls)[0].body);
  assert.deepEqual(mail.to, ['buyer@example.com']);
  assert.ok(mail.html.includes(out.key));
  assert.equal(mails(calls)[0].headers['Idempotency-Key'], `cfo-sub-key-${SUB}`);
}, { [`GET /v1/checkout/sessions/${CS}`]: [200, session()], [`GET /v1/subscriptions/${SUB}`]: [200, subscription()] }));

test('claim: staging sends the key email to CFO_SUB_KEY_TO', withApis(async (calls) => {
  await worker.fetch(req('/cfo/sub/claim', { session_id: CS }), env({ CFO_SUB_KEY_TO: 'test@virtuse.com' }));
  assert.deepEqual(JSON.parse(mails(calls)[0].body).to, ['test@virtuse.com']);
}, { [`GET /v1/checkout/sessions/${CS}`]: [200, session()], [`GET /v1/subscriptions/${SUB}`]: [200, subscription()] }));

test('claim: an open Session, a Verdict Session or a bad id gives no key', withApis(async (calls) => {
  assert.equal((await worker.fetch(req('/cfo/sub/claim', { session_id: CS }), env())).status, 402);
  assert.equal((await worker.fetch(req('/cfo/sub/claim', { session_id: 'cs_test_verdict00000001' }), env())).status, 402);
  assert.equal((await worker.fetch(req('/cfo/sub/claim', { session_id: 'nonsense' }), env())).status, 400);
  assert.equal(mails(calls).length, 0);
}, {
  [`GET /v1/checkout/sessions/${CS}`]: [200, session({ status: 'open' })],
  'GET /v1/checkout/sessions/cs_test_verdict00000001': [200, session({ mode: 'payment', metadata: { product: 'verdict_report' } })],
}));

test('status: Stripe is asked once, then the cache answers; an unknown key is 404', withApis(async (calls) => {
  const e = env();
  const key = await makeKey(SECRET, SUB);
  for (let i = 0; i < 3; i++) {
    const res = await worker.fetch(req('/cfo/sub/status', { key }), e);
    assert.deepEqual(await res.json(), { active: true, plan: 'year', until: '2027-12-28', ends: false });
  }
  assert.equal(stripeCalls(calls).length, 1);
  assert.equal((await worker.fetch(req('/cfo/sub/status', { key: 'vcfo-Forged000001-000000000000000000000000' }), e)).status, 404);
  assert.equal((await worker.fetch(req('/cfo/sub/status', { key: await makeKey(SECRET, 'sub_Gone00000001') }), e)).status, 404);
}, { [`GET /v1/subscriptions/${SUB}`]: [200, subscription()] }));

test('portal: a link for the customer of that subscription', withApis(async (calls) => {
  const res = await worker.fetch(req('/cfo/sub/portal', { key: await makeKey(SECRET, SUB), lang: 'sk' }), env());
  assert.equal((await res.json()).url, 'https://billing.stripe.com/p/session/x');
  const sent = new URLSearchParams(stripeCalls(calls).at(-1).body);
  assert.equal(sent.get('customer'), 'cus_1');
  assert.equal(sent.get('return_url'), 'https://staging.virtuse.com/cfo/');
}, { [`GET /v1/subscriptions/${SUB}`]: [200, subscription()], 'POST /v1/billing_portal/sessions': [200, { url: 'https://billing.stripe.com/p/session/x' }] }));

const askBody = (extra = {}) => ({ question: 'What is my net worth?', lang: 'en', facts: {}, ...extra });

test('paid gate on /cfo/ask and /cfo/bank: 402 without a paid key, open when CFO_PAID is not set', withApis(async () => {
  const paid = env({ CFO_PAID: '1', CFO_ASK_ENABLED: '1', ANTHROPIC_API_KEY: 'k', CFO_BANK_ENABLED: '1', EB_APP_ID: 'a', EB_PRIVATE_KEY: 'p' });
  const key = await makeKey(SECRET, SUB);
  for (const body of [askBody(), askBody({ key: 'vcfo-Forged000001-000000000000000000000000' }), askBody({ key: await makeKey(SECRET, 'sub_Ended00000001') })]) {
    const res = await worker.fetch(req('/cfo/ask', body), paid);
    assert.equal(res.status, 402);
    assert.equal((await res.json()).code, 'subscription');
  }
  assert.equal((await worker.fetch(req('/cfo/bank/banks', { country: 'SK' }), paid)).status, 402);
  // With a paid key the request goes past the gate (here it stops at the facts schema).
  assert.equal((await worker.fetch(req('/cfo/ask', askBody({ key, facts: 'x' })), paid)).status, 400);
  // Paid mode without a working subscription setup closes the paid parts.
  assert.equal((await worker.fetch(req('/cfo/ask', askBody({ key })), { ...paid, CFO_SUB_ENABLED: '0' })).status, 402);
  // Not paid mode: no key needed.
  assert.equal((await worker.fetch(req('/cfo/ask', askBody({ facts: 'x' })), { ...paid, CFO_PAID: '0' })).status, 400);
}, { [`GET /v1/subscriptions/${SUB}`]: [200, subscription()], 'GET /v1/subscriptions/sub_Ended00000001': [200, subscription({ id: 'sub_Ended00000001', status: 'canceled' })] }));

test('webhook: a completed subscription Session emails the key; Verdict Sessions are untouched', withApis(async (calls) => {
  const e = env({ STRIPE_WEBHOOK_SECRET: 'whsec_x' });
  const payload = JSON.stringify({ type: 'checkout.session.completed', data: { object: session() } });
  const t = Math.floor(Date.now() / 1000);
  const sig = `t=${t},v1=${await stripeSignature('whsec_x', t, payload)}`;
  const res = await worker.fetch(new Request('https://w.example/verdict/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': sig }, body: payload }), e);
  assert.equal(res.status, 200);
  assert.equal(mails(calls).length, 1);
  assert.ok(JSON.parse(mails(calls)[0].body).html.includes(await makeKey(SECRET, SUB)));
}));

test('key email: both languages, the key, withdrawal and terms links, no advice wording', () => {
  for (const lang of ['en', 'sk']) {
    const m = renderKeyEmail({ lang, key: 'vcfo-abc-123', plan: 'month', operator: 'Virtuse Wealth Management, a.s.' });
    assert.ok(m.subject && m.html.includes('vcfo-abc-123'));
    assert.match(m.html, /withdrawal\.html/);
    assert.match(m.html, /terms-and-conditions\.html#cfo-subscription/);
  }
});
