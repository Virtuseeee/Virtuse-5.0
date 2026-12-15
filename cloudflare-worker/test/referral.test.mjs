// Brief referral program (features/referral): 3 confirmed referrals = 1 month of Virtuse CFO.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { createWorker } from '../src/app.js';
import { REFERRAL_HOLD_DAYS, inviteUrl, referralCode } from '../src/features/referral/domain.js';

const ORIGIN = 'https://virtuse.com';
const DAY = 86400 * 1000;

function mockKv() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, v); },
    async delete(k) { store.delete(k); },
  };
}

function env(extra = {}) {
  return {
    RATE_LIMIT_KV: mockKv(),
    RESEND_API_KEY: 'k',
    RESEND_FROM_EMAIL: 'Virtuse <brief@virtuse.com>',
    RESEND_SEND_FROM: 'Virtuse <plan@virtuse.com>',
    RESEND_SEGMENT_ID: 'seg-brief',
    RESEND_SK_SEGMENT_ID: 'seg-sk',
    UNSUB_SECRET: 's',
    ...extra,
  };
}

const post = (path, body, ip = '1.2.3.4') => new Request('https://w.example' + path, {
  method: 'POST',
  headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: JSON.stringify(body),
});

// A fake Resend (and Stripe): contacts in a Map, every call recorded.
function fakeApis({ contacts = new Map() } = {}) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    let body = init.body || null;
    try { body = body ? JSON.parse(body) : null; } catch { /* Stripe form body */ }
    calls.push({ url: u, method: init.method, body, headers: init.headers || {} });
    if (u === 'https://api.resend.com/contacts' && init.method === 'POST') {
      if (contacts.has(body.email)) return new Response('{"message":"Contact already exists"}', { status: 409 });
      contacts.set(body.email, { email: body.email, unsubscribed: false });
      return new Response('{"id":"c"}', { status: 200 });
    }
    const m = u.match(/^https:\/\/api\.resend\.com\/contacts\/([^/]+)$/);
    if (m && init.method === 'GET') {
      const c = contacts.get(decodeURIComponent(m[1]));
      return c ? new Response(JSON.stringify(c), { status: 200 }) : new Response('{}', { status: 404 });
    }
    if (u.startsWith('https://api.stripe.com/v1/promotion_codes')) return new Response('{"code":"CFOFREE123"}', { status: 200 });
    return new Response('{"id":"x"}', { status: 200 });
  };
  return { calls, contacts, fetchImpl };
}

const emailsTo = (calls, to) => calls.filter((c) => c.url === 'https://api.resend.com/emails' && c.body.to[0] === to);

test('the welcome email carries the personal invite link and creates the referrer record', async () => {
  const e = env();
  const apis = fakeApis();
  const w = createWorker({ fetchImpl: apis.fetchImpl });
  const res = await w.fetch(post('/subscribe', { email: 'Ref@B.co', hp: '', lang: 'sk' }), e);
  assert.equal(res.status, 200);
  const code = await referralCode('s', 'ref@b.co');
  const welcome = emailsTo(apis.calls, 'Ref@B.co')[0];
  assert.ok(welcome.body.html.includes(inviteUrl(code, 'sk')), 'invite link in the welcome email');
  assert.ok(!welcome.body.html.includes('{{referral_block}}'));
  const rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.lang, 'sk');
  assert.equal(rec.confirmed, 0);
});

test('three referrals held for 7 days earn one reward; own link, repeats and unknown codes do not count', async () => {
  const e = env();
  const apis = fakeApis();
  let now = Date.UTC(2026, 11, 2);
  const w = createWorker({ fetchImpl: apis.fetchImpl, clock: () => now });
  await w.fetch(post('/subscribe', { email: 'ref@b.co', hp: '', lang: 'en' }), e);
  const code = await referralCode('s', 'ref@b.co');

  for (const [i, email] of ['f1@b.co', 'f2@b.co', 'f3@b.co'].entries()) {
    const r = await w.fetch(post('/subscribe', { email, hp: '', lang: 'en', ref: code }, `2.2.2.${i}`), e);
    assert.equal(r.status, 200);
  }
  await w.fetch(post('/subscribe', { email: 'ref@b.co', hp: '', ref: code }, '3.3.3.3'), e); // own (and existing)
  await w.fetch(post('/subscribe', { email: 'f1@b.co', hp: '', ref: code }, '3.3.3.4'), e); // repeat
  await w.fetch(post('/subscribe', { email: 'x@b.co', hp: '', ref: '0123456789' }, '3.3.3.5'), e); // unknown code
  await w.fetch(post('/subscribe', { email: 'y@b.co', hp: '', ref: '<script>' }, '3.3.3.6'), e); // junk

  let rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.pending.length, 3);
  assert.deepEqual(JSON.parse(e.RATE_LIMIT_KV.store.get('ref:idx')), [code]);

  // Day 3: nothing confirmed yet.
  now += 3 * DAY;
  await w.scheduled({}, e);
  rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.confirmed, 0);

  // One of them leaves before day 7.
  apis.contacts.get('f2@b.co').unsubscribed = true;
  now += (REFERRAL_HOLD_DAYS - 2) * DAY;
  await w.scheduled({}, e);
  rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.confirmed, 2);
  assert.equal(rec.pending.length, 0);
  assert.equal(rec.rewards.length, 0);
  assert.equal(emailsTo(apis.calls, 'ref@b.co').filter((c) => /free month/.test(c.body.subject)).length, 0);

  // A third friend joins and stays: the reward is earned. No coupon yet -> "reserved" email, no code.
  await w.fetch(post('/subscribe', { email: 'f4@b.co', hp: '', lang: 'en', ref: code }, '4.4.4.4'), e);
  now += (REFERRAL_HOLD_DAYS + 1) * DAY;
  await w.scheduled({}, e);
  rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.confirmed, 3);
  assert.equal(rec.rewards.length, 1);
  assert.equal(rec.rewards[0].code, undefined);
  let rewards = emailsTo(apis.calls, 'ref@b.co').filter((c) => /free month/.test(c.body.subject));
  assert.equal(rewards.length, 1);
  assert.match(rewards[0].body.html, /preparing your code/);

  // Next day: nothing new is sent while the coupon is still missing.
  now += DAY;
  await w.scheduled({}, e);
  assert.equal(emailsTo(apis.calls, 'ref@b.co').filter((c) => /free month/.test(c.body.subject)).length, 1);

  // CFO opens: the coupon is set, the code is created and mailed once.
  e.CFO_REFERRAL_COUPON_ID = 'coup_1';
  e.STRIPE_SECRET_KEY = 'rk_test_x';
  now += DAY;
  await w.scheduled({}, e);
  await w.scheduled({}, e);
  rec = JSON.parse(e.RATE_LIMIT_KV.store.get(`ref:c:${code}`));
  assert.equal(rec.rewards[0].code, 'CFOFREE123');
  rewards = emailsTo(apis.calls, 'ref@b.co').filter((c) => /free month/.test(c.body.subject));
  assert.equal(rewards.length, 2);
  assert.match(rewards[1].body.html, /CFOFREE123/);
  assert.equal(apis.calls.filter((c) => c.url.includes('/promotion_codes')).length, 1);
  assert.deepEqual(JSON.parse(e.RATE_LIMIT_KV.store.get('ref:idx')), []);
});

test('POST /subscribe with invite: true emails the link only to a subscriber and answers the same either way', async () => {
  const e = env();
  const apis = fakeApis({ contacts: new Map([['sub@b.co', { email: 'sub@b.co', unsubscribed: false }], ['gone@b.co', { email: 'gone@b.co', unsubscribed: true }]]) });
  const w = createWorker({ fetchImpl: apis.fetchImpl });
  for (const [i, email] of ['sub@b.co', 'gone@b.co', 'nobody@b.co'].entries()) {
    const r = await w.fetch(post('/subscribe', { email, hp: '', lang: 'sk', invite: true }, `5.5.5.${i}`), e);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  }
  assert.equal(apis.calls.filter((c) => c.url === 'https://api.resend.com/contacts' && c.method === 'POST').length, 0, 'never signs anyone up');
  const sent = apis.calls.filter((c) => c.url === 'https://api.resend.com/emails');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].body.to, ['sub@b.co']);
  assert.equal(sent[0].body.subject, 'Váš odkaz na pozvanie do Virtuse Brief');
  assert.ok(sent[0].body.html.includes(inviteUrl(await referralCode('s', 'sub@b.co'), 'sk')));
});

test('POST /subscribe with invite: true rejects a bad address and ignores the honeypot', async () => {
  const apis = fakeApis();
  const w = createWorker({ fetchImpl: apis.fetchImpl });
  assert.equal((await w.fetch(post('/subscribe', { email: 'nope', invite: true }), env())).status, 400);
  assert.equal((await w.fetch(post('/subscribe', { email: 'a@b.co', hp: 'x', invite: true }), env())).status, 200);
  assert.equal(apis.calls.length, 0);
});

test('unsubscribing deletes the referral record', async () => {
  const e = env();
  const apis = fakeApis();
  const w = createWorker({ fetchImpl: apis.fetchImpl });
  await w.fetch(post('/subscribe', { email: 'ref@b.co', hp: '' }), e);
  const code = await referralCode('s', 'ref@b.co');
  assert.ok(e.RATE_LIMIT_KV.store.has(`ref:c:${code}`));
  const welcome = emailsTo(apis.calls, 'ref@b.co')[0];
  const unsub = welcome.body.html.match(/href="([^"]*\/unsubscribe\?[^"]*)"/)[1].replace(/&amp;/g, '&');
  const r = await w.fetch(new Request(unsub), e);
  assert.equal(r.status, 200);
  assert.ok(!e.RATE_LIMIT_KV.store.has(`ref:c:${code}`));
});

test('a sign-up never fails because of the referral code', async () => {
  const e = env();
  e.RATE_LIMIT_KV.get = async (k) => { if (String(k).startsWith('ref:')) throw new Error('kv down'); return null; };
  const apis = fakeApis();
  const w = createWorker({ fetchImpl: apis.fetchImpl });
  const r = await w.fetch(post('/subscribe', { email: 'a@b.co', hp: '', ref: '0123456789' }), e);
  assert.equal(r.status, 200);
  assert.equal(emailsTo(apis.calls, 'a@b.co').length, 1, 'welcome still sent');
});

test('the default export still answers /subscribe', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = fakeApis().fetchImpl;
  try {
    const r = await worker.fetch(post('/subscribe', { email: 'z@b.co', hp: '' }), env());
    assert.equal(r.status, 200);
  } finally { globalThis.fetch = orig; }
});

test('the CFO checkout takes promotion codes only once the referral coupon is set', async () => {
  const { checkoutParams } = await import('../src/features/cfo-sub/domain.js');
  const base = { STRIPE_PRICE_ID_CFO_MONTH: 'p_m', STRIPE_PRICE_ID_CFO_YEAR: 'p_y' };
  assert.equal(checkoutParams(base, ORIGIN, 'month', 'en').allow_promotion_codes, undefined);
  assert.equal(checkoutParams({ ...base, CFO_REFERRAL_COUPON_ID: 'coup_1' }, ORIGIN, 'month', 'en').allow_promotion_codes, true);
});
