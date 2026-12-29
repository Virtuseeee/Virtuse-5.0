// Offline tests for the ETF part of build.mjs (mocked Yahoo responses, temporary files).
// Run: node --test btc-charts-build/build.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { etf, ETFS } from './build.mjs';

const NOW = Date.parse('2026-12-29T04:21:00Z');
const DAYS = [];   // weekdays, close enough to a trading calendar for these tests
for (let t = Date.parse('2024-01-11T00:00:00Z'); t <= Date.parse('2026-12-28T00:00:00Z'); t += 864e5) {
  if (![0, 6].includes(new Date(t).getUTCDay())) DAYS.push(new Date(t).toISOString().slice(0, 10));
}
const START = s => (s === 'BTC' ? '2024-07-31' : '2024-01-11');
const VOL = 2e6, CLOSE = 25;   // 50 million USD a day

// `days` per fund; a null bar = Yahoo lists the day with no close and no volume
const chart = (days, holes = [], type = 'ETF', k = 1) => ({ chart: { result: [{
  meta: { instrumentType: type, longName: 'Fund' },
  timestamp: days.map(d => Date.parse(d + 'T14:30:00Z') / 1000),
  indicators: { quote: [{ close: days.map(d => (holes.includes(d) ? null : CLOSE * k)), volume: days.map(d => (holes.includes(d) ? null : VOL)) }] },
}] } });
const source = (over = {}) => async url => {
  const s = decodeURIComponent(/chart\/([^?]+)/.exec(url)[1]);
  if (over[s] instanceof Error) throw over[s];
  return over[s] || chart(DAYS.filter(d => d >= START(s)));
};
const storedDoc = (end = '2026-12-14', drop = []) => {
  const days = DAYS.filter(d => d <= end);
  return { generated: '2026-12-15T16:10:00.000Z', asOf: end, days,
    funds: ETFS.filter(t => !drop.includes(t)).map(t => ({ t, name: 'Fund', usd: days.map(d => (d >= START(t) ? 49 : 0)) })), source: 'x' };
};
const file = doc => {
  const f = join(mkdtempSync(join(tmpdir(), 'etf-')), 'btc-etf.json');
  if (doc) writeFileSync(f, JSON.stringify(doc));
  return f;
};
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const recent = from => chart(DAYS.filter(d => d >= from));
const fails = async (f, fetchJson, re) => {
  const before = existsSync(f) ? readFileSync(f, 'utf8') : null;
  await assert.rejects(etf({ out: f, fetchJson, now: NOW }), re);
  assert.equal(existsSync(f) ? readFileSync(f, 'utf8') : null, before, 'the last good file must stay as it was');
};

test('full history for every fund: built with and without a stored file', async () => {
  for (const doc of [null, storedDoc()]) {
    const f = file(doc);
    await etf({ out: f, fetchJson: source(), now: NOW });
    const d = read(f);
    assert.equal(d.asOf, '2026-12-28');
    assert.deepEqual(d.days, DAYS);
    assert.deepEqual(d.funds.map(x => x.t), ETFS);
    assert.ok(d.funds.every(x => x.usd.length === DAYS.length && x.usd.at(-1) === 50));
    assert.equal(d.funds.find(x => x.t === 'BTC').usd[0], 0, 'before its first trading day');
  }
});

test('truncated ARKB that joins the stored history: old values kept, new days added', async () => {
  const f = file(storedDoc());
  await etf({ out: f, fetchJson: source({ ARKB: recent('2026-12-15') }), now: NOW });
  const d = read(f), a = d.funds.find(x => x.t === 'ARKB').usd, i = d.days.indexOf('2026-12-14');
  assert.equal(d.asOf, '2026-12-28');
  assert.ok(a.slice(0, i + 1).every(v => v === 49));
  assert.ok(a.slice(i + 1).every(v => v === 50));
});

test('a day without a usable bar is 0, and never replaces a stored value', async () => {
  const f = file(storedDoc());
  const holes = ['2026-12-11', '2026-12-18'];
  await etf({ out: f, fetchJson: source({ ARKB: chart(DAYS.filter(d => d >= '2026-12-10'), holes) }), now: NOW });
  const d = read(f), a = d.funds.find(x => x.t === 'ARKB').usd;
  assert.equal(a[d.days.indexOf('2026-12-11')], 49);
  assert.equal(a[d.days.indexOf('2026-12-18')], 0);
  // next run, Yahoo now has the day: filled with the real bar
  await etf({ out: f, fetchJson: source({ ARKB: recent('2026-12-16') }), now: NOW });
  assert.equal(read(f).funds.find(x => x.t === 'ARKB').usd[d.days.indexOf('2026-12-18')], 50);
});

test('a gap between the stored history and the new bars is refused', async () => {
  await fails(file(storedDoc()), source({ ARKB: recent('2026-12-17') }), /ARKB: Yahoo starts on 2026-12-17.*2 trading day\(s\) missing/);
});

test('truncated history with nothing stored (no file, no such fund, broken file) is refused', async () => {
  const src = source({ ARKB: recent('2026-12-15') });
  await fails(file(null), src, /ARKB: only \d+ days from 2026-12-15 and no stored history/);
  await fails(file(storedDoc('2026-12-14', ['ARKB'])), src, /ARKB: only .* no stored history/);
  const broken = file(null);
  writeFileSync(broken, '{"days":');
  await fails(broken, src, /no stored history/);
});

test('total source failure, one failing fund and an empty answer keep the last good file', async () => {
  await fails(file(storedDoc()), async () => { throw new Error('HTTP 503'); }, /HTTP 503/);
  await fails(file(storedDoc()), source({ ARKB: new Error('HTTP 404') }), /HTTP 404/);
  await fails(file(storedDoc()), source({ ARKB: chart([]) }), /ARKB: no usable days/);
});

test('dates going backwards, a fund that stopped trading, another unit and a non-ETF are refused', async () => {
  const until = end => Object.fromEntries(ETFS.map(s => [s, chart(DAYS.filter(d => d >= START(s) && d <= end))]));
  await fails(file(storedDoc()), source(until('2026-12-10')), /before the stored 2026-12-14/);
  await fails(file(storedDoc()), source({ ARKB: chart(DAYS.filter(d => d <= '2026-12-18')) }), /ARKB: no usable bar in the last 4 trading days/);
  await fails(file(storedDoc()), source({ ARKB: chart(DAYS, [], 'ETF', 3) }), /ARKB: new values are 3\.06 times/);
  await fails(file(storedDoc()), source({ ARKB: chart(DAYS, [], 'EQUITY') }), /not an ETF/);
});
