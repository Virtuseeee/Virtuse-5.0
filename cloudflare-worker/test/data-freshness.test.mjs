// Daily data freshness check: what counts as a problem, what is only a note, and
// that an alert goes to vasilisin@virtuse.com only. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorker } from '../src/app.js';
import { dataFreshnessProblems, bratislavaDay, DAILY_FILES, NOT_DAILY, CFO_PRICES_FILE, CFO_PRICES_URL } from '../src/features/data-freshness/checks.js';
import { runDataFreshness, ALERT_TO } from '../src/features/data-freshness/handler.js';
import { createResendClient } from '../src/infra/resend.js';
const createServices = (e, f) => ({ resend: createResendClient(e.RESEND_API_KEY, f) });

const NOW = Date.parse('2026-11-26T06:40:00Z'); // 07:40 in Bratislava
const PULSE_OK = JSON.stringify({ updated: '2026-11-26T05:51:21Z', items: [{ title: 'a', excerpt: 'b', title_sk: 'a', excerpt_sk: 'b' }] });

// One fake site. `src` / `prod` = data date per file on GitHub main / virtuse.com.
function site({ src = {}, prod = {}, missing = [], httpError = [], pulse = PULSE_OK, pulseStatus = 200, fallback = '2026-11-10T05:32:50Z', funds = '2026-11-13', liveFunds = funds, generated = {}, m2 = '2026-10-01', today = '2026-11-26', cfo = {}, cfoStatus = 200 } = {}) {
  const calls = [];
  const doc = (file, day) => {
    if (file === 'macro.json') return { generated: `${day}T04:17:57Z` };
    if (file === 'btc-treasuries.json') return { as_of: day, generated: `${day}T04:18:00Z` };
    const at = file in generated ? generated[file] : `${day}T04:17:53Z`;
    return { asOf: day, ...(at ? { generated: at } : {}), ...(file === 'btc-m2-equities.json' ? { m2: m2 ? { asOf: m2 } : {} } : {}) };
  };
  const fetchImpl = async (url, init) => {
    const u = String(url);
    calls.push({ url: u, body: init?.body ? JSON.parse(init.body) : null });
    if (u === 'https://api.resend.com/emails') return new Response('{"id":"e"}', { status: 200 });
    if (u.endsWith('/pulse.json')) return new Response(pulse, { status: pulseStatus });
    if (u.endsWith('news-pulse.json')) return new Response(JSON.stringify({ updated: fallback }), { status: 200 });
    if (u === CFO_PRICES_URL) {
      const doc = { builtAt: `${today}T02:59Z`, fx: { date: today }, prices: { instruments: [{ id: 'VWCE', date: today }, { id: 'BTC', date: today }] }, ...cfo };
      return new Response(JSON.stringify(doc), { status: cfoStatus });
    }
    const file = u.split('/').pop();
    const isRaw = u.includes('raw.githubusercontent.com');
    if (httpError.includes(file) && isRaw) return new Response('x', { status: 503 });
    if (missing.includes(file) && isRaw) return new Response('{}', { status: 200 });
    if (file === 'funds-vs-bitcoin.json') return new Response(JSON.stringify({ asOf: isRaw ? funds : liveFunds }), { status: 200 });
    const day = (isRaw ? src : prod)[file] || today;
    return new Response(JSON.stringify(doc(file, day)), { status: 200 });
  };
  return { fetchImpl, calls };
}

const TEN_DAYS_OLD = Object.fromEntries(DAILY_FILES.map((f) => [f.file, '2026-11-16']));

test('Bratislava day, not UTC', () => {
  assert.equal(bratislavaDay(Date.parse('2026-11-25T23:30:00Z')), '2026-11-26');
});

test('fresh data: no problems (a file one day behind, as by design, is fine)', async () => {
  const { fetchImpl } = site({ src: { 'btc-monthly-returns.json': '2026-11-25', 'bitcoin-vs-commodities.json': '2026-11-25' } });
  const r = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.deepEqual(r.problems, []);
  assert.ok(r.notes.some((n) => /news-pulse\.json is from 2026-11-10 \(16 days old\)/.test(n)));
  assert.ok(r.notes.some((n) => /funds-vs-bitcoin\.json on GitHub main has data as of 2026-11-13 \(13 days old, limit 14\)/.test(n)));
});

test('an old asOf on GitHub is a problem', async () => {
  const { fetchImpl } = site({ src: { 'asset-returns.json': '2026-11-21' } });
  const { problems } = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /asset-returns\.json on GitHub main is from 2026-11-21 \(5 days old, limit 2\)/);
});

test('a missing date field and an HTTP error are problems', async () => {
  const { fetchImpl } = site({ missing: ['macro.json'], httpError: ['btc-treasuries.json'] });
  const { problems } = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.equal(problems.length, 2);
  assert.ok(problems.some((p) => /macro\.json on GitHub main has no readable "generated" date/.test(p)));
  assert.ok(problems.some((p) => /btc-treasuries\.json on GitHub main could not be read \(HTTP 503\)/.test(p)));
});

test('production copy 10 days behind: a note by default (option C), a problem with checkProdCopy', async () => {
  const { fetchImpl } = site({ prod: TEN_DAYS_OLD });
  const off = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.deepEqual(off.problems, []);
  assert.ok(off.notes.some((n) => /^Production copies .*asset-returns\.json 10 days, bitcoin-vs-commodities\.json 10 days, .*macro\.json 10 days, .*btc-etf\.json 10 days behind GitHub main\.$/.test(n)));
  const on = await dataFreshnessProblems({ fetchImpl, now: NOW, checkProdCopy: true });
  assert.equal(on.problems.length, DAILY_FILES.length);
  assert.ok(on.problems.every((p) => /^Production copy: .* is from 2026-11-16, 10 days behind GitHub main \(2026-11-26\)/.test(p)));
});

test('Pulse older than 4 h is a problem (read from the Worker when no KV value is given)', async () => {
  const { fetchImpl } = site({ pulse: JSON.stringify({ updated: '2026-11-25T05:51:21Z', items: [{ title: 'a', title_sk: 'a' }] }) });
  const { problems } = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^Pulse: last published 2026-11-25T05:51:21Z; the 2026-11-26 publish had not arrived by 06:40 UTC\.$/);
});

test('Pulse is judged at 06:40 UTC: a later run passes on time, an early run uses yesterday', async () => {
  const { fetchImpl } = site();
  const late = await dataFreshnessProblems({ fetchImpl, now: Date.parse('2026-11-26T15:00:00Z') });
  assert.deepEqual(late.problems, []);
  const yday = site({ pulse: JSON.stringify({ updated: '2026-11-25T05:40:00Z', items: [{ title: 'a', title_sk: 'a' }] }) });
  const early = await dataFreshnessProblems({ fetchImpl: yday.fetchImpl, now: Date.parse('2026-11-26T05:00:00Z') });
  assert.deepEqual(early.problems, []);
});

test('Pulse endpoint down is one problem, not two', async () => {
  const { fetchImpl } = site({ pulseStatus: 503 });
  const { problems } = await dataFreshnessProblems({ fetchImpl, now: NOW });
  assert.deepEqual(problems, ['Pulse: https://virtuse-newsletter.virtuse-ai.workers.dev/pulse.json answers HTTP 503.']);
});

const env = (o = {}) => ({ RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'Virtuse <brief@virtuse.com>', RATE_LIMIT_KV: {}, ...o });
const mails = (calls) => calls.filter((c) => c.url === 'https://api.resend.com/emails');
async function runWith(e, opts) {
  const s = site(opts);
  const result = await runDataFreshness({ env: e, now: NOW, fetch: s.fetchImpl, services: createServices(e, s.fetchImpl) });
  return { result, calls: s.calls };
}

test('healthy day: no email', async () => {
  const { result, calls } = await runWith(env({ DATA_ALERT_TO: ALERT_TO }));
  assert.equal(result.ok, true);
  assert.equal(mails(calls).length, 0);
});

test('problem: one email, to vasilisin@virtuse.com only', async () => {
  const { result, calls } = await runWith(env({ DATA_ALERT_TO: ALERT_TO }), { src: { 'macro.json': '2026-11-20' } });
  assert.equal(result.sent, true);
  const m = mails(calls);
  assert.equal(m.length, 1);
  assert.deepEqual(m[0].body.to, ['vasilisin@virtuse.com']);
  assert.equal(m[0].body.subject, 'Virtuse data check 2026-11-26: 1 problem');
  assert.match(m[0].body.html, /macro\.json on GitHub main is from 2026-11-20/);
  assert.match(m[0].body.html, /https:\/\/virtuse\.com\/asset-returns\.html/);
  assert.doesNotMatch(JSON.stringify(m[0].body), /info@virtuse\.com/);
});

test('no DATA_ALERT_TO, or any other address: nothing is sent and info@ is never used', async () => {
  for (const to of [undefined, '', 'info@virtuse.com', 'VASILISIN@virtuse.com', 'someone@example.com']) {
    const { result, calls } = await runWith(env({ DATA_ALERT_TO: to, BRIEF_ALERT_TO: 'info@virtuse.com', VERDICT_ALERT_TO: 'info@virtuse.com' }), { src: { 'macro.json': '2026-11-20' } });
    assert.equal(result.ok, false);
    assert.equal(result.sent, false, String(to));
    assert.equal(mails(calls).length, 0, String(to));
  }
});

test('CHECK_PROD_COPY="0" keeps the production copy out; "1" turns it on', async () => {
  const off = await runWith(env({ DATA_ALERT_TO: ALERT_TO, CHECK_PROD_COPY: '0' }), { prod: TEN_DAYS_OLD });
  assert.equal(off.result.ok, true);
  const on = await runWith(env({ DATA_ALERT_TO: ALERT_TO, CHECK_PROD_COPY: '1' }), { prod: TEN_DAYS_OLD });
  assert.equal(on.result.problems.length, DAILY_FILES.length);
  assert.ok(mails(on.calls)[0].body.subject.endsWith(`: ${DAILY_FILES.length} problems`));
});

test('the cron runs both checks and still returns the Brief check result', async () => {
  const s = site({ src: { 'macro.json': '2026-11-20' } });
  const e = env({ DATA_ALERT_TO: ALERT_TO, PULSE_KV: { get: async () => PULSE_OK } });
  const result = await createWorker({ fetchImpl: s.fetchImpl, clock: () => NOW }).scheduled({}, e, {});
  assert.equal(typeof result.ok, 'boolean');
  assert.ok(Array.isArray(result.problems));
  const data = mails(s.calls).filter((m) => /Virtuse data check/.test(m.body.subject));
  assert.equal(data.length, 1);
  assert.deepEqual(data[0].body.to, ['vasilisin@virtuse.com']);
});

// ---- limits per file (audits/data-freshness-2026-12-29.md)
const at = (day) => Date.parse(`${day}T06:40:00Z`);
const pulseOn = (day) => JSON.stringify({ updated: `${day}T05:51:21Z`, items: [{ title: 'a', title_sk: 'a' }] });
const check = async (day, opts) => dataFreshnessProblems({ fetchImpl: site({ today: day, pulse: pulseOn(day), funds: day, m2: `${day.slice(0, 7)}-01`, ...opts }).fetchImpl, now: at(day) });
const minus = (day, n) => new Date(Date.parse(day) - n * 864e5).toISOString().slice(0, 10);

for (const [file, max] of [['asset-returns.json', 2], ['btc-monthly-returns.json', 2], ['btc-treasuries.json', 2], ['macro.json', 2], ['realized-price.json', 2], ['btc-mvrv.json', 2], ['btc-m2-equities.json', 5], ['btc-etf.json', 5]]) {
  test(`${file}: ${max} days are fine, ${max + 1} alert, a missing date or a failed request alerts`, async () => {
    const D = '2026-11-26';
    assert.deepEqual((await check(D, { src: { [file]: minus(D, max) } })).problems, []);
    const old = (await check(D, { src: { [file]: minus(D, max + 1) } })).problems;
    assert.equal(old.length, 1);
    assert.ok(old[0].includes(`${file} on GitHub main is from ${minus(D, max + 1)} (${max + 1} days old, limit ${max})`), old[0]);
    assert.match((await check(D, { missing: [file] })).problems[0], /has no readable/);
    assert.match((await check(D, { httpError: [file] })).problems[0], /could not be read \(HTTP 503\)/);
  });
}

test('the ETF file of 14 December alerts on 29 December', async () => {
  const { problems } = await check('2026-12-29', { src: { 'btc-etf.json': '2026-12-14' } });
  assert.deepEqual(problems, ['Source: btc-etf.json on GitHub main is from 2026-12-14 (15 days old, limit 5); the daily data Action is not updating it.']);
});

test('old data in a file written today: the message does not blame the Action', async () => {
  const { problems } = await check('2026-12-29', { src: { 'asset-returns.json': '2026-12-25' }, generated: { 'asset-returns.json': '2026-12-29T04:21:16Z' } });
  assert.deepEqual(problems, ['Source: asset-returns.json on GitHub main is from 2026-12-25 (4 days old, limit 2); the file was written on 2026-12-29, but its source has no newer data.']);
});

test('US M2 inside btc-m2-equities.json alerts on its own date, but not between two monthly releases', async () => {
  const D = '2027-09-28'; // release day: the newest value is still July
  assert.deepEqual((await check(D, { m2: '2027-07-01' })).problems, []);
  const late = (await check('2027-10-02', { m2: '2027-07-01' })).problems;
  assert.deepEqual(late, ['Source: US M2 in btc-m2-equities.json on GitHub main is from 2027-07-01 (93 days old, limit 92); the monthly update did not arrive.']);
  assert.match((await check(D, { m2: null })).problems[0], /US M2 in btc-m2-equities\.json on GitHub main has no readable "m2\.asOf" date/);
});

const GOLD = 'bitcoin-vs-commodities.json';
for (const [day, asOf, age] of [['2026-12-21', '2026-12-18', 3], ['2026-12-27', '2026-12-24', 3], ['2026-12-28', '2026-12-24', 4]]) {
  test(`commodities on ${day}: markets closed since ${asOf}, a note and no alert`, async () => {
    const r = await check(day, { src: { [GOLD]: asOf }, generated: { [GOLD]: `${day}T03:07:06Z` } });
    assert.deepEqual(r.problems, []);
    assert.ok(r.notes.some((n) => n.startsWith(`Source: ${GOLD} was written on ${day} with market data from ${asOf} (${age} days old)`)), r.notes.join('\n'));
  });
}

test('commodities: an old or missing "generated", or data older than 5 days, alerts', async () => {
  const D = '2026-12-28';
  const p = async (asOf, gen) => (await check(D, { src: { [GOLD]: asOf }, generated: { [GOLD]: gen } })).problems;
  assert.deepEqual(await p('2026-12-24', '2026-12-26T03:15:00Z'), []);
  assert.match((await p('2026-12-24', '2026-12-25T03:18:00Z'))[0], /was last written on 2026-12-25 \(3 days ago, limit 2\); the daily data Action is not updating it/);
  assert.match((await p('2026-12-27', null))[0], /has no readable "generated" date/);
  assert.deepEqual(await p('2026-12-23', `${D}T03:07:06Z`), []);
  assert.match((await p('2026-12-22', `${D}T03:07:06Z`))[0], /is from 2026-12-22 \(6 days old, limit 5\); the file was written on 2026-12-28/);
  assert.equal((await check(D, { missing: [GOLD] })).problems.length, 1);
});

test('funds: a note up to 14 days, an alert above, with no date or when it cannot be read; a server copy behind main is a note', async () => {
  const D = '2026-12-29';
  const ok = await check(D, { funds: '2026-12-15', liveFunds: '2026-11-06' });
  assert.deepEqual(ok.problems, []);
  assert.ok(ok.notes.some((n) => /still from 2026-11-06; the newer file on GitHub main is waiting for a deploy/.test(n)));
  assert.match((await check(D, { funds: '2026-12-14' })).problems[0], /data as of 2026-12-14 \(15 days old, limit 14\); rebuild it by hand/);
  assert.match((await check(D, { funds: null })).problems[0], /^Funds: .* has no readable "asOf" date/);
  assert.match((await check(D, { httpError: ['funds-vs-bitcoin.json'] })).problems[0], /^Funds: .*HTTP 503/);
});

test('stale ETF and funds data: one email, to vasilisin@virtuse.com only', async () => {
  const { result, calls } = await runWith(env({ DATA_ALERT_TO: ALERT_TO, BRIEF_ALERT_TO: 'info@virtuse.com' }), { src: { 'btc-etf.json': '2026-11-12' }, funds: '2026-11-06' });
  assert.equal(result.problems.length, 2);
  assert.equal(mails(calls).length, 1);
  assert.deepEqual(mails(calls)[0].body.to, ['vasilisin@virtuse.com']);
});

const cfoCheck = (day, cfo, cfoStatus) => check(day, { cfo, cfoStatus });
const CFO = 'CFO prices: prices.json on GitHub main';

test('CFO prices: one old price is a problem even when builtAt is new; 5 days is fine', async () => {
  const at = (date) => ({ prices: { instruments: [{ id: 'VWCE', date }, { id: 'BTC', date: '2026-12-29' }] } });
  assert.deepEqual((await cfoCheck('2026-12-29', at('2026-12-24'))).problems, []);
  assert.deepEqual((await cfoCheck('2026-12-29', at('2026-12-23'))).problems, [`${CFO} has 1 of 2 prices older than 5 days: VWCE (2026-12-23); the CFO app still counts with them.`]);
  assert.deepEqual((await cfoCheck('2026-12-29', at(undefined))).problems, [`${CFO} has 1 of 2 prices older than 5 days: VWCE (no date); the CFO app still counts with them.`]);
});

test('CFO prices: old ECB rates are a problem', async () => {
  assert.deepEqual((await cfoCheck('2026-12-29', { fx: { date: '2026-12-24' } })).problems, []);
  assert.deepEqual((await cfoCheck('2026-12-29', { fx: { date: '2026-12-23' } })).problems, [`${CFO} has ECB rates from 2026-12-23 (6 days old, limit 5).`]);
});

test('CFO prices: an unreadable or empty file is a problem', async () => {
  assert.deepEqual((await cfoCheck('2026-12-29', {}, 503)).problems, [`${CFO} could not be read (HTTP 503).`]);
  assert.deepEqual((await cfoCheck('2026-12-29', { fx: null, prices: null })).problems, [`${CFO} has no readable "fx.date".`, `${CFO} has no instruments.`]);
});

test('every data file a daily workflow publishes is monitored or listed in NOT_DAILY', () => {
  const known = new Set([...DAILY_FILES.map((f) => f.file), ...Object.keys(NOT_DAILY), CFO_PRICES_FILE]);
  for (const wf of ['asset-returns.yml', 'commodities.yml', 'cfo-prices.yml']) {
    const yml = readFileSync(new URL(`../../.github/workflows/${wf}`, import.meta.url), 'utf8').replace(/^\s*#.*$/gm, '');
    const files = [...new Set([...yml.matchAll(/\b(?:data|public)\/([\w-]+\.json)\b/g)].map((m) => m[1]))];
    assert.ok(files.length, `${wf}: no data files found`);
    assert.deepEqual(files.filter((f) => !known.has(f)), [], `${wf} publishes a file without an age limit: add it to DAILY_FILES in checks.js`);
  }
});
