import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../src/index.js';
import { PARTNERS, validatePayload, renderSendEmail } from '../src/features/send/domain.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE_PARTNERS = JSON.parse(
  readFileSync(path.join(HERE, '..', '..', 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'partners.json'), 'utf8')
).partners;
const ORIGIN = 'https://virtuse.com';

const PLAN = { goal: 'buy', country: 'sk', experience: 'new', custody: 'any', amount: 'm', partners: ['21bitcoin', 'kraken'] };
const STACKING = {
  initial: 500, contribution: 100, frequency: 'monthly', years: 10, returnPct: 20,
  invested: 12500, projected: 48123.4, lowestFeePartner: '21bitcoin',
};
const LOAN = {
  cashNeeded: 20000, btcPrice: 90000, ltvPct: 40, aprPct: 12.5, years: 2,
  taxIfSold: 3800, interestTotal: 5000, collateralBtc: 0.5556, liquidationPrice: 63000,
};

function mockKv() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, v); },
  };
}

function env() {
  return {
    RATE_LIMIT_KV: mockKv(),
    RESEND_API_KEY: 'k',
    RESEND_FROM_EMAIL: 'Virtuse <brief@virtuse.com>',
    RESEND_SEGMENT_ID: 'seg',
    UNSUB_SECRET: 's',
  };
}

function req(body, { origin = ORIGIN, ip = '1.2.3.4' } = {}) {
  return new Request('https://w.example/send', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify(body),
  });
}

function withFetch(fn) {
  return async () => {
    const calls = [];
    const orig = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
      return new Response('{}', { status: 200 });
    };
    try { await fn(calls); } finally { globalThis.fetch = orig; }
  };
}

test('every partner link host is a partner host in data/partners.json', () => {
  const hosts = new Set(SITE_PARTNERS.flatMap((p) => p.hosts));
  for (const [id, p] of Object.entries(PARTNERS)) {
    const host = new URL(p.url).hostname.replace(/^www\./, '');
    assert.ok(hosts.has(host), `${id}: ${host} not in data/partners.json`);
  }
  assert.equal(Object.keys(PARTNERS).length, SITE_PARTNERS.length);
});

test('plan payload: known ids only, 1-3 partners', () => {
  assert.equal(validatePayload('plan', 'concierge', PLAN).ok, true);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, goal: 'yolo' }).ok, false);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, partners: ['evil'] }).ok, false);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, partners: [] }).ok, false);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, partners: ['kraken', 'kraken'] }).ok, false);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, partners: ['toString'] }).ok, false);
  assert.equal(validatePayload('plan', 'stacking', PLAN).ok, false);
  // Mining/tax/treasury/earn: the Partner Finder skips experience + custody.
  const mining = { goal: 'mining', country: 'de', amount: 'l', partners: ['oneminers'] };
  assert.equal(validatePayload('plan', 'concierge', mining).ok, true);
  assert.equal(validatePayload('plan', 'concierge', { ...mining, custody: 'self' }).ok, false);
  assert.equal(validatePayload('plan', 'concierge', { ...PLAN, custody: undefined }).ok, false);
  const html = renderSendEmail({ kind: 'plan', source: 'concierge', payload: mining, lang: 'en', brief: false }).html;
  assert.doesNotMatch(html, /Experience|Custody|undefined/);
});

test('result payload: bounded numbers, extra keys dropped', () => {
  const ok = validatePayload('result', 'stacking', { ...STACKING, note: '<a href=x>click</a>' });
  assert.equal(ok.ok, true);
  assert.equal('note' in ok.value, false);
  assert.equal(validatePayload('result', 'stacking', { ...STACKING, years: 999 }).ok, false);
  assert.equal(validatePayload('result', 'stacking', { ...STACKING, projected: '1e9' }).ok, false);
  assert.equal(validatePayload('result', 'loan', LOAN).ok, true);
  assert.equal(validatePayload('result', 'loan', { ...LOAN, ltvPct: NaN }).ok, false);
  assert.equal(validatePayload('result', 'tax', { country: 'de', inheritanceScore: 60, inheritanceMax: 105 }).ok, true);
  assert.equal(validatePayload('result', 'tax', { country: 'xx', inheritanceScore: 60, inheritanceMax: 105 }).ok, false);
});

test('plan email: neutral wording, tracked links, language fallbacks', () => {
  const sk = renderSendEmail({ kind: 'plan', source: 'concierge', payload: PLAN, lang: 'sk', brief: false });
  assert.match(sk.subject, /Partner Finder/);
  assert.match(sk.html, /Partneri, ktorí zodpovedajú vašim kritériám/);
  assert.match(sk.html, /https:\/\/virtuse\.com\/sk\/buy-bitcoin\.html\?utm_source=email/);
  assert.match(sk.html, /21bitcoin\.app\.link\/invite\/\?code=VIRTUSE&amp;utm_source=email&amp;utm_medium=plan/);
  assert.doesNotMatch(sk.html, /best|odporúč|recommend/i);

  // German page: English text, German category page.
  const de = renderSendEmail({ kind: 'plan', source: 'concierge', payload: PLAN, lang: 'de', brief: true });
  assert.match(de.html, /Partners matching your criteria/);
  assert.match(de.html, /virtuse\.com\/de\/buy-bitcoin\.html/);
  assert.match(de.html, /Virtuse Brief/);

  const en = renderSendEmail({ kind: 'plan', source: 'concierge', payload: PLAN, lang: 'en', brief: false });
  assert.match(en.html, /https:\/\/virtuse\.com\/buy-bitcoin\.html\?/);
});

test('result emails format numbers per language', () => {
  const cs = renderSendEmail({ kind: 'result', source: 'stacking', payload: STACKING, lang: 'cs', brief: false });
  assert.match(cs.html, /48\s123\s€/);
  assert.match(cs.html, /10 let/);
  assert.match(cs.html, /cs\/stacking\.html/);
  const en = renderSendEmail({ kind: 'result', source: 'loan', payload: LOAN, lang: 'en', brief: false });
  assert.match(en.html, /€63,000/);
  assert.match(en.html, /12\.5%/);
  assert.match(en.html, /0\.5556 BTC/);
  const tax = renderSendEmail({ kind: 'result', source: 'tax', payload: { country: 'de', inheritanceScore: 60, inheritanceMax: 105 }, lang: 'sk', brief: false });
  assert.match(tax.html, /Nemecko/);
  assert.match(tax.html, /sk\/tax-agent\.html\?country=de/);
  assert.match(tax.html, /nie daňové poradenstvo/);
  assert.match(tax.html, /60 \/ 105/);
  assert.equal(validatePayload('result', 'tax', { country: 'de', inheritanceScore: 110, inheritanceMax: 105 }).ok, false);
  assert.equal(validatePayload('result', 'tax', { country: 'de', inheritanceScore: 1.5, inheritanceMax: 105 }).ok, false);
});

test('POST /send: sends one email, stores nothing without brief', withFetch(async (calls) => {
  const e = env();
  const res = await worker.fetch(req({ email: 'a@b.co', hp: '', lang: 'sk', kind: 'plan', source: 'concierge', payload: PLAN }), e);
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.deepEqual(calls[0].body.to, ['a@b.co']);
  assert.equal(calls[0].body.from, 'Virtuse <brief@virtuse.com>');
}));

test('POST /send with brief: email, contact, welcome email', withFetch(async (calls) => {
  const e = env();
  e.RESEND_SEND_FROM = 'Virtuse <plan@virtuse.com>';
  const res = await worker.fetch(req({ email: 'a@b.co', lang: 'cs', kind: 'result', source: 'tax', payload: { country: 'cz', inheritanceScore: 40, inheritanceMax: 105 }, brief: true }), e);
  assert.equal(res.status, 200);
  assert.deepEqual(calls.map((c) => c.url), ['https://api.resend.com/emails', 'https://api.resend.com/contacts', 'https://api.resend.com/emails']);
  assert.equal(calls[0].body.from, 'Virtuse <plan@virtuse.com>');
  assert.equal(calls[1].body.properties.lang, 'en'); // no cs welcome template yet
}));

test('POST /send rejects bad input before calling Resend', withFetch(async (calls) => {
  const e = env();
  const bad = [
    { email: 'nope', kind: 'plan', source: 'concierge', payload: PLAN },
    { email: 'a@b.co', kind: 'checklist', source: 'concierge', payload: PLAN },
    { email: 'a@b.co', kind: 'plan', source: 'concierge', payload: { ...PLAN, partners: ['x'] } },
  ];
  for (const b of bad) assert.equal((await worker.fetch(req(b), e)).status, 400);
  assert.equal((await worker.fetch(req({ email: 'a@b.co', kind: 'plan', source: 'concierge', payload: PLAN }, { origin: 'https://evil.example' }), e)).status, 403);
  const hp = await worker.fetch(req({ email: 'a@b.co', hp: 'x', kind: 'plan', source: 'concierge', payload: PLAN }), e);
  assert.equal(hp.status, 200);
  assert.equal(calls.length, 0);
}));

test('POST /send: at most 3 per address per hour, across IPs', withFetch(async () => {
  const e = env();
  const body = { email: 'Same@b.co', kind: 'plan', source: 'concierge', payload: PLAN };
  const statuses = [];
  for (let i = 0; i < 4; i++) statuses.push((await worker.fetch(req(body, { ip: `9.9.9.${i}` }), e)).status);
  assert.deepEqual(statuses, [200, 200, 200, 429]);
  assert.ok([...e.RATE_LIMIT_KV.store.keys()].every((k) => !k.includes('@')));
}));

test('checklist: every partner has 3-5 steps and sources; unapproved ones are refused', async () => {
  const { default: CHECKLISTS } = await import('../src/generated/checklists.js');
  assert.deepEqual(Object.keys(CHECKLISTS).sort(), Object.keys(PARTNERS).sort());
  for (const [id, c] of Object.entries(CHECKLISTS)) {
    assert.ok(c.steps.en.length >= 3 && c.steps.en.length <= 5, id);
    assert.ok(c.sources.length >= 1, id);
    if (!c.approved) assert.equal(validatePayload('checklist', 'partner_click', { partner: id }).ok, false, id);
  }
  assert.equal(validatePayload('checklist', 'concierge', { partner: 'kraken' }).ok, false);
  assert.equal(validatePayload('checklist', 'partner_click', { partner: 'nope' }).ok, false);
});

test('checklist email: steps, partner link, sources; SK steps when translated, else EN', async () => {
  const { default: CHECKLISTS } = await import('../src/generated/checklists.js');
  const saved = CHECKLISTS.kraken.approved;
  CHECKLISTS.kraken.approved = true;
  try {
    assert.equal(validatePayload('checklist', 'partner_click', { partner: 'kraken', extra: '<x>' }).ok, true);
    const sk = renderSendEmail({ kind: 'checklist', source: 'partner_click', payload: { partner: 'kraken' }, lang: 'sk', brief: false });
    assert.match(sk.subject, /Registrácia u Kraken/);
    assert.match(sk.html, /Výber do vlastnej peňaženky/);
    assert.match(sk.html, /proinvite\.kraken\.com\/9f1e\/lj72d37e\?utm_source=email&amp;utm_medium=checklist/);
    assert.match(sk.html, /support\.kraken\.com/);
    assert.match(sk.html, /7\. 10\. 2026/);
    assert.match(renderSendEmail({ kind: 'checklist', source: 'partner_click', payload: { partner: 'kraken' }, lang: 'en', brief: false }).html, /7 October 2026/);
    CHECKLISTS.ledger.approved = true;
    const fallback = renderSendEmail({ kind: 'checklist', source: 'partner_click', payload: { partner: 'ledger' }, lang: 'sk', brief: false });
    assert.ok(fallback.html.includes(CHECKLISTS.ledger.steps.en[0].text.slice(0, 20)));
  } finally {
    CHECKLISTS.kraken.approved = saved;
    CHECKLISTS.ledger.approved = false;
  }
});

// --- verdict_lite (Lite score from verdict.html) ----------------------------
const LITE = { score: 70, grade: 'B', band: 0, gaps: ['tax', 'reserve', 'custody'], areas: { size: 8, reserve: 6, debt: 10, tax: 2, custody: 7, fall: 8 } };

test('verdict_lite payload: score, grade and band must follow the areas; gap ids from the allowlist', () => {
  assert.deepEqual(validatePayload('verdict_lite', 'verdict', { ...LITE, extra: 'x' }).value, LITE);
  const bad = [
    [{ ...LITE, score: 75 }, 'score does not match areas'],
    [{ ...LITE, score: 101 }, 'bad score'],
    [{ ...LITE, grade: 'A' }, 'bad grade'],
    [{ ...LITE, band: 1 }, 'bad band'],
    [{ ...LITE, gaps: ['tax', 'partner'] }, 'unknown gap'],
    [{ ...LITE, gaps: ['tax', 'tax'] }, 'duplicate gap'],
    [{ ...LITE, gaps: [] }, 'gaps must list 1 to 3 ids'],
    [{ ...LITE, gaps: ['tax', 'reserve', 'custody', 'keys'] }, 'gaps must list 1 to 3 ids'],
    [{ ...LITE, areas: { ...LITE.areas, tax: 11 } }, 'bad areas.tax'],
    [{ ...LITE, areas: { ...LITE.areas, fall: 2.5 } }, 'bad areas.fall'],
  ];
  for (const [p, err] of bad) assert.equal(validatePayload('verdict_lite', 'verdict', p).error, err);
  assert.equal(validatePayload('verdict_lite', 'concierge', LITE).ok, false);
});

test('verdict_lite email: grade, score, band and gap titles from Worker strings, EN and SK', () => {
  const en = renderSendEmail({ kind: 'verdict_lite', source: 'verdict', payload: LITE, lang: 'en', brief: false });
  assert.equal(en.subject, 'Your Virtuse Verdict Lite score: B · 70/100');
  assert.match(en.html, /Basics in place/);
  assert.match(en.html, /The sale rule in your country/);
  assert.doesNotMatch(en.html, /partners that match|debt first|reserve first|before you buy/i);
  assert.match(en.html, /utm_source=verdict&amp;utm_medium=email&amp;utm_campaign=lite_score/);
  assert.match(en.html, /https:\/\/virtuse\.com\/verdict\.html\?consult=1/);
  assert.match(en.html, /not investment, tax or legal advice/);
  assert.doesNotMatch(en.html.replace(/<[^>]+>/g, ' '), /\b(best|recommended|top)\b/i);
  const sk = renderSendEmail({ kind: 'verdict_lite', source: 'verdict', payload: LITE, lang: 'sk', brief: false });
  assert.equal(sk.subject, 'Vaše Virtuse Verdict Lite skóre: B · 70/100');
  assert.match(sk.html, /Základy máte/);
  assert.match(sk.html, /https:\/\/virtuse\.com\/sk\/concierge\.html\?/);
  // other site languages fall back to the English email
  assert.match(renderSendEmail({ kind: 'verdict_lite', source: 'verdict', payload: LITE, lang: 'de', brief: false }).subject, /^Your Virtuse/);
});

test('POST /send verdict_lite: one email; with brief one contact and one welcome', withFetch(async (calls) => {
  const e = env();
  assert.equal((await worker.fetch(req({ email: 'a@b.co', hp: '', lang: 'sk', kind: 'verdict_lite', source: 'verdict', payload: LITE }), e)).status, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.subject, /B · 70\/100/);
  calls.length = 0;
  assert.equal((await worker.fetch(req({ email: 'c@d.co', lang: 'en', kind: 'verdict_lite', source: 'verdict', payload: LITE, brief: true }), e)).status, 200);
  assert.deepEqual(calls.map((c) => c.url), ['https://api.resend.com/emails', 'https://api.resend.com/contacts', 'https://api.resend.com/emails']);
  calls.length = 0;
  assert.equal((await worker.fetch(req({ email: 'a@b.co', kind: 'verdict_lite', source: 'verdict', payload: { ...LITE, gaps: ['<b>x</b>'] } }), e)).status, 400);
  assert.equal(calls.length, 0);
}));

function withResendStatus(status, fn, msg = 'Invalid `to` field. Please use our testing email address instead of domains like `example.com`.') {
  return async () => {
    const orig = globalThis.fetch;
    let n = 0;
    globalThis.fetch = async () => { n++; return new Response(JSON.stringify({ message: msg }), { status }); };
    try { await fn(() => n); } finally { globalThis.fetch = orig; }
  };
}

const LITE_BODY = { email: 'qa@b.co', lang: 'en', kind: 'verdict_lite', source: 'verdict', payload: LITE };

test('POST /send: Resend 422 -> 400 invalid_recipient, attempt not counted', withResendStatus(422, async () => {
  const e = env();
  for (let i = 0; i < 6; i++) {
    const res = await worker.fetch(req(LITE_BODY), e);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).code, 'invalid_recipient');
  }
  // every counter was given back
  assert.ok([...e.RATE_LIMIT_KV.store.values()].every((v) => String(v).split(':')[0] === '0'));
}));

test('POST /send: Resend 5xx stays 502', withResendStatus(500, async () => {
  assert.equal((await worker.fetch(req(LITE_BODY), env())).status, 502);
}));

test('POST /send: invalid payloads are not counted; own key, not the signup one', withFetch(async () => {
  const e = env();
  for (let i = 0; i < 8; i++) {
    assert.equal((await worker.fetch(req({ ...LITE_BODY, payload: { ...LITE, score: 75 } }), e)).status, 400);
  }
  assert.equal(e.RATE_LIMIT_KV.store.size, 0);
  assert.equal((await worker.fetch(req(LITE_BODY), e)).status, 200);
  const keys = [...e.RATE_LIMIT_KV.store.keys()];
  assert.ok(keys.some((k) => /^sendlimit:ip:[a-f0-9]{64}$/.test(k)), 'the IP is kept only as a hash');
  assert.ok(!keys.some((k) => k.includes('1.2.3.4')));
  assert.ok(!keys.some((k) => k.startsWith('ratelimit:')));
}));

test('POST /send: per-IP limit from SEND_IP_LIMIT_PER_HOUR, 429 carries rate_limited', withFetch(async () => {
  const e = { ...env(), SEND_IP_LIMIT_PER_HOUR: '7', SEND_ADDRESS_LIMIT_PER_HOUR: '50' };
  const statuses = [];
  for (let i = 0; i < 8; i++) statuses.push((await worker.fetch(req({ ...LITE_BODY, email: `u${i}@b.co` }), e)).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 200, 200, 429]);
  const last = await worker.fetch(req({ ...LITE_BODY, email: 'z@b.co' }), e);
  assert.equal((await last.json()).code, 'rate_limited');
  // default without the env var is 20 per IP
  const d = env();
  const ds = [];
  for (let i = 0; i < 21; i++) ds.push((await worker.fetch(req({ ...LITE_BODY, email: `v${i}@b.co` }), d)).status);
  assert.deepEqual(ds, [...Array(20).fill(200), 429]);
}));

test('POST /send: a Resend 4xx about our setup (missing from) is 502, not invalid_recipient', withResendStatus(422, async () => {
  assert.equal((await worker.fetch(req(LITE_BODY), env())).status, 502);
}, 'Missing `from` field.'));

test('POST /send: no sender configured -> 502 before calling Resend', withResendStatus(200, async (calls) => {
  const e = env(); delete e.RESEND_FROM_EMAIL;
  assert.equal((await worker.fetch(req(LITE_BODY), e)).status, 502);
  assert.equal(calls(), 0);
}));

// KV refuses a second write to one key within a second. The hourly email cap is
// one key for all visitors, so two unrelated emails in the same second must
// both go out, never end as HTTP 500 (found in the cfo-eval run of 2 Dec 2026).
test('send: a refused write on the shared hourly email cap still sends the email', withFetch(async (calls) => {
  const e = env();
  const put = e.RATE_LIMIT_KV.put.bind(e.RATE_LIMIT_KV);
  let refused = 0;
  e.RATE_LIMIT_KV.put = async (k, v) => {
    if (k.startsWith('emailcap:')) { refused++; throw new Error('KV PUT failed: 429 Too Many Requests'); }
    return put(k, v);
  };
  const res = await worker.fetch(req({ email: 'a@example.com', kind: 'result', source: 'loan', payload: LOAN, lang: 'en' }), e);
  assert.equal(res.status, 200);
  assert.ok(refused >= 1, 'the cap write was attempted');
  assert.ok(calls.some((c) => /resend\.com\/emails/.test(c.url)), 'the email was sent');
}));
