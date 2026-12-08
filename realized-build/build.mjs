// Builds data/realized-price.json for realized-price.html: Bitcoin's daily
// price and realized price in USD since July 2010 (CoinMetrics community API).
// The community tier has no realized cap, but it has the MVRV ratio
// (CapMVRVCur = market cap / realized cap), so
//   realized price = realized cap / supply = PriceUSD / CapMVRVCur.
// Checked against BGeometrics' realized price: 1 Dec 2026, 52,846 vs 52,827 USD.
// Node 18+, no dependencies.
// Run: node realized-build/build.mjs
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'realized-price.json');

// `generated` = when the data last changed, not when the build last ran, so a
// run with the same numbers leaves the file untouched (nothing to commit).
function sameData(path, data) {
  if (!existsSync(path)) return false;
  try {
    const { generated: _a, ...prev } = JSON.parse(readFileSync(path, 'utf8'));
    const { generated: _b, ...next } = data;
    return JSON.stringify(prev) === JSON.stringify(next);
  } catch { return false; }
}

async function getJSON(url) {
  let lastErr;
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'virtuse realized-price build' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) { lastErr = e; await new Promise(s => setTimeout(s, 5000 * (i + 1))); }
  }
  throw new Error(`${url}: ${lastErr.message}`);
}

// 4 significant digits below 1,000 USD (early prices are fractions of a dollar), whole dollars above
const px = v => (v >= 1000 ? Math.round(v) : +v.toPrecision(4));
const addDay = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

async function main() {
  let url = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD,CapMVRVCur&frequency=1d&start_time=2010-07-18&paging_from=start&page_size=10000';
  const rows = [];
  while (url) {
    const j = await getJSON(url);
    for (const r of j.data) {
      const p = +r.PriceUSD, m = +r.CapMVRVCur;
      if (p > 0 && m > 0) rows.push([r.time.slice(0, 10), p, p / m]);
    }
    url = j.next_page_url || null;
  }
  if (rows.length < 5000) throw new Error(`only ${rows.length} days`);
  // the page derives every date from `start` + index, so the series must have no gaps
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] !== addDay(rows[i - 1][0], 1)) throw new Error(`gap after ${rows[i - 1][0]} (next ${rows[i][0]})`);
  }
  const last = rows[rows.length - 1];
  const mvrv = last[1] / last[2];
  if (!(mvrv > 0.2 && mvrv < 10)) throw new Error(`implausible MVRV ${mvrv} on ${last[0]}`);

  const data = {
    generated: new Date().toISOString(),
    asOf: last[0],
    start: rows[0][0],
    price: rows.map(r => px(r[1])),
    realized: rows.map(r => px(r[2])),
    source: 'CoinMetrics community data: PriceUSD (daily reference rate) and CapMVRVCur; realized price = PriceUSD / CapMVRVCur.',
  };
  if (sameData(OUT, data)) { console.log(`Unchanged: ${OUT} (as of ${data.asOf})`); return; }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data) + '\n');
  console.log(`Wrote ${OUT}: ${rows.length} days, ${data.start}..${data.asOf}, price ${px(last[1])}, realized ${px(last[2])}, MVRV ${mvrv.toFixed(2)}`);
}

main().catch(e => { console.error(`::error title=Realized price build::${e.message}`); process.exit(1); });
