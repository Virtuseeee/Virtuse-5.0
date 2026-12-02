// Unit tests for the shared kernel: rate limiter, crypto helpers, router,
// and the Resend / Turnstile adapters (with an injected fetch).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKvLimiter } from '../src/shared/rate-limiter.js';
import { equalBytes, equalStrings, hmacSha256Hex, sha256Hex } from '../src/shared/crypto.js';
import { ANY, on, pipeline, prefix } from '../src/http/router.js';
import { clientIp, readJson } from '../src/http/request.js';
import { corsHeaders } from '../src/http/responses.js';
import { createResendClient } from '../src/infra/resend.js';
import { verifyTurnstile } from '../src/infra/turnstile.js';

function memoryKv() {
  const store = new Map();
  const puts = [];
  return {
    store, puts,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v, o) { puts.push([k, v, o]); store.set(k, v); },
  };
}

test('limiter counts up to max, then refuses without counting', async () => {
  const kv = memoryKv();
  let now = 1_000_000;
  const limiter = createKvLimiter(kv, () => now);
  const results = [];
  for (let i = 0; i < 4; i++) results.push(await limiter.exceeded('k', 3, 600));
  assert.deepEqual(results, [false, false, false, true]);
  assert.equal(kv.store.get('k'), `3:${1_000_000 + 600_000}`);
  assert.deepEqual(kv.puts.at(-1), ['k', `3:${1_000_000 + 600_000}`, { expirationTtl: 600 }]);
});

test('limiter window is fixed: later attempts do not move its end', async () => {
  const kv = memoryKv();
  let now = 0;
  const limiter = createKvLimiter(kv, () => now);
  assert.equal(await limiter.exceeded('k', 2, 600), false);
  now = 500_000;
  assert.equal(await limiter.exceeded('k', 2, 600), false);
  assert.deepEqual(kv.puts.at(-1), ['k', '2:600000', { expirationTtl: 100 }]);
  assert.equal(await limiter.exceeded('k', 2, 600), true);
  now = 600_001;   // the window that began at 0 is over, whatever KV still holds
  assert.equal(await limiter.exceeded('k', 2, 600), false);
  // a bare count written by the old limiter starts a new window with that count
  kv.store.set('old', '1');
  assert.equal(await limiter.exceeded('old', 2, 600), false);
  assert.equal(await limiter.exceeded('old', 2, 600), true);
});

test('claimOnce succeeds once per window', async () => {
  const limiter = createKvLimiter(memoryKv());
  assert.equal(await limiter.claimOnce('r', 10), true);
  assert.equal(await limiter.claimOnce('r', 10), false);
});

// KV refuses a second write to one key within a second (found in the cfo-eval run of 2 Dec 2026).
function refusingKv(times) {
  const kv = memoryKv();
  const put = kv.put.bind(kv);
  kv.refused = 0;
  kv.put = async (...a) => {
    if (kv.refused < times) { kv.refused++; throw new Error('KV PUT failed: 429 Too Many Requests'); }
    return put(...a);
  };
  return kv;
}

test('limiter: a refused write never throws; a visitor key is tried once more, then counts as over the limit', async () => {
  const waits = [];
  const wait = async (ms) => { waits.push(ms); };
  const once = refusingKv(1);
  assert.equal(await createKvLimiter(once, () => 1000, wait).exceeded('ip:abc', 3, 600), false, 'second try is counted');
  assert.equal(once.store.get('ip:abc'), '1:601000');
  assert.equal(waits.length, 1);
  assert.ok(waits[0] >= 1100, 'waits past the one-second window');
  const twice = refusingKv(2);
  assert.equal(await createKvLimiter(twice, () => 1000, wait).exceeded('ip:abc', 3, 600), true);
  assert.equal(twice.store.has('ip:abc'), false);
});

test('limiter: a key shared by all visitors lets the request through without waiting', async () => {
  const waits = [];
  const kv = refusingKv(1);
  const limiter = createKvLimiter(kv, () => 1000, async (ms) => { waits.push(ms); });
  assert.equal(await limiter.exceeded('emailcap:forms:2026-12-02T10', 120, 3600, { onWriteError: 'allow' }), false);
  assert.equal(waits.length, 0);
});

test('limiter: refused refund and claim do not throw; a refused claim is not ours', async () => {
  const kv = memoryKv();
  const limiter = createKvLimiter(kv, () => 1000);
  assert.equal(await limiter.exceeded('k', 3, 600), false);
  kv.put = async () => { throw new Error('KV PUT failed: 429 Too Many Requests'); };
  await limiter.refund('k', 600);
  assert.equal(kv.store.get('k'), '1:601000');
  assert.equal(await limiter.claimOnce('c', 10), false);
});

test('crypto helpers match known vectors and compare safely', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    await hmacSha256Hex('key', 'The quick brown fox jumps over the lazy dog'),
    'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8'
  );
  assert.equal(equalStrings('abc', 'abc'), true);
  assert.equal(equalStrings('abc', 'abd'), false);
  assert.equal(equalStrings('abc', 'ab'), false);
  assert.equal(equalBytes(new Uint8Array([1, 2]), new Uint8Array([1, 2])), true);
  assert.equal(equalBytes(new Uint8Array([1, 2]), new Uint8Array([1])), false);
});

test('router: first matching step answers, in order', async () => {
  const seen = [];
  const step = (name) => () => { seen.push(name); return new Response(name); };
  const route = pipeline(
    on(['GET'], '/a', step('a')),
    on(ANY, ['/b', '/c'], step('bc')),
    on(ANY, prefix('/p/'), step('p')),
    (ctx) => (ctx.method === 'POST' ? undefined : new Response('gate')),
    step('fallback')
  );
  const run = async (method, path) => (await route({ method, path })).text();
  assert.equal(await run('GET', '/a'), 'a');
  assert.equal(await run('POST', '/a'), 'fallback');
  assert.equal(await run('PUT', '/c'), 'bc');
  assert.equal(await run('GET', '/p/x'), 'p');
  assert.equal(await run('GET', '/p'), 'gate');
});

test('router throws when no step answers', async () => {
  await assert.rejects(pipeline(on(['GET'], '/x', () => new Response('')))({ method: 'GET', path: '/y' }), /No step answered/);
});

test('request helpers', async () => {
  const r = (body, headers = {}) => new Request('https://w.example/', { method: 'POST', body, headers });
  assert.equal(clientIp(r('', { 'CF-Connecting-IP': '9.9.9.9' })), '9.9.9.9');
  assert.equal(clientIp(r('')), 'unknown');
  assert.deepEqual(await readJson(r('{"a":1}')), { ok: true, value: { a: 1 } });
  assert.deepEqual(await readJson(r('{')), { ok: false });
});

test('CORS echoes allowed origins only', () => {
  assert.equal(corsHeaders('https://virtuse.com')['Access-Control-Allow-Origin'], 'https://virtuse.com');
  assert.equal(corsHeaders('https://evil.example')['Access-Control-Allow-Origin'], 'https://staging.virtuse.com');
});

test('Resend adapter: auth, duplicates, 404 on unsubscribe, labelled errors', async () => {
  const calls = [];
  let reply = () => new Response('{}', { status: 200 });
  const resend = createResendClient('rk', async (url, init) => { calls.push({ url, init }); return reply(url, init); });

  await resend.sendEmail({ to: ['a@b.co'] });
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer rk');
  assert.equal(calls[0].init.body, '{"to":["a@b.co"]}');

  reply = () => new Response('Contact already exists', { status: 422 });
  assert.deepEqual(await resend.createContact({ email: 'a@b.co' }), { created: false, duplicate: true });
  assert.deepEqual(await resend.addToAudience('aud', { email: 'a@b.co' }, 'x'), { created: false });

  reply = () => new Response('', { status: 404 });
  await resend.unsubscribeFromAudience('aud', 'a+b@c.co', 'x');
  assert.equal(calls.at(-1).url, 'https://api.resend.com/audiences/aud/contacts/a%2Bb%40c.co');
  assert.equal(calls.at(-1).init.method, 'PATCH');

  reply = () => new Response('boom', { status: 500 });
  await assert.rejects(resend.sendEmail({}, 'Resend waitlist email failed'), /^Error: Resend waitlist email failed \(status 500\): boom$/);
  await assert.rejects(resend.createContact({}), /^Error: Resend contacts API failed \(status 500\): boom$/);
});

test('Turnstile adapter accepts only our hosts and never throws', async () => {
  const hosts = ['virtuse.com'];
  const answer = (out) => async () => new Response(JSON.stringify(out));
  const warn = console.warn; const error = console.error;
  console.warn = () => {}; console.error = () => {};
  try {
    assert.equal(await verifyTurnstile({ secret: 's', token: 't', ip: '1.1.1.1', allowedHosts: hosts, fetchImpl: answer({ success: true, hostname: 'virtuse.com' }) }), true);
    assert.equal(await verifyTurnstile({ secret: 's', token: 't', allowedHosts: hosts, fetchImpl: answer({ success: true, hostname: 'evil.example' }) }), false);
    assert.equal(await verifyTurnstile({ secret: 's', token: '', allowedHosts: hosts, fetchImpl: answer({ success: true, hostname: 'virtuse.com' }) }), false);
    assert.equal(await verifyTurnstile({ secret: 's', token: 't', allowedHosts: hosts, fetchImpl: async () => { throw new Error('down'); } }), false);
  } finally {
    console.warn = warn; console.error = error;
  }
});
