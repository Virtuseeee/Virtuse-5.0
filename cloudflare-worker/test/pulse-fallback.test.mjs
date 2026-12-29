// The saved copy of the Brief Pulse (scripts/pulse-fallback.mjs): replaced only by a valid,
// newer document. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refreshPulseFallback } from '../scripts/pulse-fallback.mjs';

const NOW = Date.parse('2026-12-29T12:00:00Z');
const pulse = (updated, o = {}) => ({
  updated,
  market: { btc_usd: 48939, change_24h_pct: 1.2, fees: 'low', fee_sat_vb: 2, sources: 'mempool.space' },
  items: [{ title: 'Bitcoin test', title_sk: 'Bitcoin skúška', source: 'Test', url: 'https://example.com/a', tag: 'ETF', published: '2026-12-29T04:00:00Z', excerpt: 'Bitcoin.', excerpt_sk: 'Bitcoin.' }],
  archive: { items: [] },
  ...o,
});
const setup = (saved) => {
  const file = join(mkdtempSync(join(tmpdir(), 'pulse-')), 'news-pulse.json');
  if (saved !== undefined) writeFileSync(file, saved);
  return file;
};
const answer = (body, status = 200) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const OLD = JSON.stringify(pulse('2026-12-28T05:43:18Z'));
const NEW = pulse('2026-12-29T05:43:18Z');

test('a newer valid Pulse replaces the saved copy and keeps its own stamp and Slovak text', async () => {
  const file = setup(OLD);
  assert.equal(await refreshPulseFallback({ file, fetchImpl: answer(NEW), now: NOW }), 'updated');
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), NEW);
  const text = readFileSync(file, 'utf8');
  assert.equal(await refreshPulseFallback({ file, fetchImpl: answer(NEW), now: NOW }), 'unchanged');
  assert.equal(readFileSync(file, 'utf8'), text);
});

test('a missing or broken saved copy is replaced', async () => {
  for (const saved of [undefined, 'not json', '{}']) {
    const file = setup(saved);
    assert.equal(await refreshPulseFallback({ file, fetchImpl: answer(NEW), now: NOW }), 'updated');
  }
});

test('the saved copy stays when the Worker fails or its document is invalid or older', async () => {
  const cases = [
    [answer('x', 503), /HTTP 503/],
    [async () => { throw new Error('network down'); }, /network down/],
    [answer('<html>'), /not valid JSON/],
    [answer(pulse('2026-12-29T05:43:18Z', { items: [] })), /items must be an array/],
    [answer(pulse('29 December')), /updated must be/],
    [answer(pulse('2026-12-29T05:43:18Z', { note: 'x'.repeat(17000) })), /larger than/],
    [answer(pulse('2026-12-27T05:43:18Z')), /older than the saved copy/],
  ];
  for (const [fetchImpl, reason] of cases) {
    const file = setup(OLD);
    await assert.rejects(refreshPulseFallback({ file, fetchImpl, now: NOW }), reason);
    assert.equal(readFileSync(file, 'utf8'), OLD);
  }
});
