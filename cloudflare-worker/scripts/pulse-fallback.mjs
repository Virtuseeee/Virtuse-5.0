#!/usr/bin/env node
// Refreshes news/news-pulse.json, the saved copy of the Brief Pulse that news.js shows when
// the Worker does not answer. Run by .github/workflows/asset-returns.yml; reads the public
// Worker /pulse.json and writes one file, nothing else.
//   node cloudflare-worker/scripts/pulse-fallback.mjs [path to the saved copy]
// The saved copy is replaced only by a valid document (the same rules as a publish,
// features/pulse/schema.js) with a newer "updated" stamp. The stamp is never changed.
// Exit 1 when the Worker fails or its document is invalid or older; the saved copy then stays.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PULSE_MAX_BYTES, pulseErrors } from '../src/features/pulse/schema.js';
import { PULSE_URL } from '../src/features/data-freshness/checks.js';

const FILE = fileURLToPath(new URL('../../Kimi_Agent_Virtuse%2520MiCA%2520Partners/news/news-pulse.json', import.meta.url));

// Returns 'updated' or 'unchanged'; throws with the reason when the saved copy must stay.
export async function refreshPulseFallback({ file = FILE, fetchImpl = fetch, now = Date.now() } = {}) {
  const res = await fetchImpl(PULSE_URL, { headers: { 'User-Agent': 'virtuse-pulse-fallback', Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`the Worker answers HTTP ${res.status}`);
  const raw = await res.text();
  if (Buffer.byteLength(raw) > PULSE_MAX_BYTES) throw new Error(`the Pulse is larger than ${PULSE_MAX_BYTES} bytes`);
  let doc;
  try { doc = JSON.parse(raw); } catch { throw new Error('the Pulse is not valid JSON'); }
  const errors = pulseErrors(doc, now);
  if (errors.length) throw new Error(`the Pulse is not valid: ${errors.join('; ')}`);

  let saved = null;
  try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch { /* no readable saved copy: any valid Pulse is better */ }
  const savedAt = Date.parse(saved?.updated);
  if (Number.isFinite(savedAt)) {
    const age = Date.parse(doc.updated) - savedAt;
    if (age < 0) throw new Error(`the Pulse from ${doc.updated} is older than the saved copy from ${saved.updated}`);
    if (age === 0 && JSON.stringify(doc) === JSON.stringify(saved)) return 'unchanged';
  }
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  return 'updated';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const file = process.argv[2] || FILE;
    const result = await refreshPulseFallback({ file });
    console.log(`Saved Pulse ${result}: ${JSON.parse(readFileSync(file, 'utf8')).updated}`);
  } catch (e) {
    console.error(`Saved Pulse kept: ${e.message}`);
    process.exit(1);
  }
}
