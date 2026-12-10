// Builds data/btc-m2-equities.json for the Bitcoin Data pages us-m2.html and
// equities-correlation.html (btc-charts.js):
//   m2:  US M2 money stock, monthly, seasonally adjusted, billions of USD
//        (FRED series M2SL, Board of Governors of the Federal Reserve System, release H.6)
//   eq:  daily closes of the S&P 500 (^GSPC) and the Nasdaq 100 (^NDX) from Yahoo Finance
// The Bitcoin price itself stays in data/realized-price.json; the pages join the two
// by date, so `eq.days` holds ISO dates and `m2.first` the first month.
// Also builds data/btc-mvrv.json for mvrv-z-score.html: Bitcoin's daily market
// capitalisation in millions of USD since 18 July 2010 (CoinMetrics community API,
// CapMrktCurUSD). The page takes the realized cap from it and realized-price.json:
// realized cap = market cap * realized price / price.
// And data/btc-etf.json for us-etf-average-price.html: the daily dollar trading volume
// (share volume * closing price, millions of USD) of each US spot Bitcoin ETF since
// 11 January 2024, from Yahoo Finance. The page turns it into a volume-weighted
// average Bitcoin price. This is trading volume, not creations and redemptions.
// The files are built independently: one source failing leaves the others fresh.
// Node 18+, no dependencies.
// Run: node btc-charts-build/build.mjs
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-m2-equities.json');
const OUT_MVRV = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-mvrv.json');
const BTC_START = '2010-07-18';     // first day of data/realized-price.json
const OUT_ETF = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-etf.json');
const ETF_START = '2024-01-11';     // first trading day of the US spot Bitcoin ETFs
// BTC = Grayscale Bitcoin Mini Trust ETF (from 31 July 2024). GBTC traded before as a trust; only its days from ETF_START count.
const ETFS = ['IBIT', 'FBTC', 'GBTC', 'ARKB', 'BITB', 'HODL', 'BRRR', 'EZBC', 'BTCO', 'BTCW', 'BTC'];
const FIRST_MONTH = '2009-07-01';   // one year before the Bitcoin price series, for 12-month changes
const FIRST_DAY = '2010-07-16';     // last US trading day before the Bitcoin price series starts (18 July 2010)

// `generated` = when the data last changed, not when the build last ran
function sameData(path, data) {
  if (!existsSync(path)) return false;
  try {
    const { generated: _a, ...prev } = JSON.parse(readFileSync(path, 'utf8'));
    const { generated: _b, ...next } = data;
    return JSON.stringify(prev) === JSON.stringify(next);
  } catch { return false; }
}

async function get(url, as) {
  let lastErr;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (virtuse btc-charts build)' }, signal: AbortSignal.timeout(45000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return as === 'json' ? await r.json() : await r.text();
    } catch (e) { lastErr = e; await new Promise(s => setTimeout(s, 4000 * (i + 1))); }
  }
  throw new Error(`${url}: ${lastErr.message}`);
}

async function m2() {
  const csv = await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=M2SL', 'text');
  const rows = csv.trim().split('\n').slice(1).map(l => l.split(',')).filter(r => /^\d{4}-\d\d-01$/.test(r[0]) && +r[1] > 0 && r[0] >= FIRST_MONTH);
  if (rows.length < 190) throw new Error(`M2SL: only ${rows.length} months`);
  // the page derives every month from `first` + index, so the series must have no gaps
  for (let i = 1; i < rows.length; i++) {
    const [y, m] = rows[i - 1][0].split('-').map(Number), next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    if (rows[i][0] !== next) throw new Error(`M2SL: gap after ${rows[i - 1][0]}`);
  }
  const last = +rows[rows.length - 1][1];
  if (!(last > 15000 && last < 60000)) throw new Error(`M2SL: implausible latest value ${last}`);
  return { first: rows[0][0], asOf: rows[rows.length - 1][0], vals: rows.map(r => +r[1]) };
}

async function yahoo(symbol) {
  const p1 = Math.floor(Date.parse(FIRST_DAY + 'T00:00:00Z') / 1000), p2 = Math.floor(Date.now() / 1000) + 86400;
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d`, 'json');
  const res = j.chart.result[0], close = res.indicators.quote[0].close, out = new Map();
  // a bar dated today is still open until the US close (21:00 UTC): leave it out
  const now = new Date(), today = now.toISOString().slice(0, 10), open = now.getUTCHours() < 22;
  res.timestamp.forEach((t, k) => {
    const d = new Date(t * 1000).toISOString().slice(0, 10);
    if (close[k] > 0 && !(open && d >= today)) out.set(d, Math.round(close[k] * 100) / 100);
  });
  if (out.size < 4000) throw new Error(`${symbol}: only ${out.size} days`);
  return out;
}

const addDay = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

async function mvrv() {
  let url = `https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=CapMrktCurUSD&frequency=1d&start_time=${BTC_START}&paging_from=start&page_size=10000`;
  const rows = [];
  while (url) {
    const j = await get(url, 'json');
    for (const r of j.data) if (+r.CapMrktCurUSD > 0) rows.push([r.time.slice(0, 10), +r.CapMrktCurUSD]);
    url = j.next_page_url || null;
  }
  if (rows.length < 5000 || rows[0][0] !== BTC_START) throw new Error(`market cap: ${rows.length} days from ${rows[0] && rows[0][0]}`);
  // the page derives every date from `start` + index, so the series must have no gaps
  for (let i = 1; i < rows.length; i++) if (rows[i][0] !== addDay(rows[i - 1][0], 1)) throw new Error(`market cap: gap after ${rows[i - 1][0]}`);
  const last = rows[rows.length - 1];
  if (!(last[1] > 1e11 && last[1] < 1e14)) throw new Error(`market cap: implausible latest value ${last[1]}`);
  const data = {
    generated: new Date().toISOString(), asOf: last[0], start: rows[0][0],
    mcap: rows.map(r => +(r[1] / 1e6).toPrecision(6)),   // millions of USD
    source: 'CoinMetrics community data: CapMrktCurUSD (daily market capitalisation), in millions of USD.',
  };
  if (sameData(OUT_MVRV, data)) { console.log(`Unchanged: ${OUT_MVRV} (as of ${data.asOf})`); return; }
  mkdirSync(dirname(OUT_MVRV), { recursive: true });
  writeFileSync(OUT_MVRV, JSON.stringify(data) + '\n');
  console.log(`Wrote ${OUT_MVRV}: ${rows.length} days ${data.start}..${data.asOf}, market cap ${Math.round(last[1] / 1e9)} billion USD`);
}

async function etfOne(symbol) {
  const p1 = Math.floor(Date.parse(ETF_START + 'T00:00:00Z') / 1000), p2 = Math.floor(Date.now() / 1000) + 86400;
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d`, 'json');
  const res = j.chart.result[0], q = res.indicators.quote[0], usd = new Map();
  if (res.meta.instrumentType !== 'ETF') throw new Error(`${symbol}: Yahoo lists it as ${res.meta.instrumentType}, not an ETF`);
  const now = new Date(), today = now.toISOString().slice(0, 10), open = now.getUTCHours() < 22;
  (res.timestamp || []).forEach((t, k) => {
    const d = new Date(t * 1000).toISOString().slice(0, 10);
    if (d >= ETF_START && q.close[k] > 0 && q.volume[k] > 0 && !(open && d >= today)) usd.set(d, q.close[k] * q.volume[k]);
  });
  if (usd.size < 100) throw new Error(`${symbol}: only ${usd.size} days`);
  return { t: symbol, name: res.meta.longName || res.meta.shortName || symbol, usd };
}

async function etf() {
  const F = [];
  for (const s of ETFS) F.push(await etfOne(s));   // one at a time: Yahoo throttles bursts
  const days = [...new Set(F.flatMap(f => [...f.usd.keys()]))].sort();
  if (days[0] !== ETF_START || days.length < 500) throw new Error(`ETFs: ${days.length} days from ${days[0]}`);
  const data = {
    generated: new Date().toISOString(), asOf: days[days.length - 1], days,
    funds: F.map(f => ({ t: f.t, name: f.name, usd: days.map(d => (f.usd.has(d) ? +(f.usd.get(d) / 1e6).toPrecision(5) : 0)) })),   // millions of USD
    source: 'Yahoo Finance: daily share volume * closing price of each US spot Bitcoin ETF, in millions of USD.',
  };
  if (sameData(OUT_ETF, data)) { console.log(`Unchanged: ${OUT_ETF} (as of ${data.asOf})`); return; }
  mkdirSync(dirname(OUT_ETF), { recursive: true });
  writeFileSync(OUT_ETF, JSON.stringify(data) + '\n');
  console.log(`Wrote ${OUT_ETF}: ${F.length} funds, ${days.length} days ${days[0]}..${data.asOf}`);
}

async function macro() {
  const [M, spx, ndx] = await Promise.all([m2(), yahoo('^GSPC'), yahoo('^NDX')]);
  const days = [...spx.keys()].filter(d => ndx.has(d)).sort();
  if (days.length < 4000) throw new Error(`only ${days.length} common trading days`);
  const data = {
    generated: new Date().toISOString(),
    asOf: days[days.length - 1],
    m2: M,
    eq: { days, spx: days.map(d => spx.get(d)), ndx: days.map(d => ndx.get(d)) },
    source: 'M2: FRED series M2SL (Board of Governors of the Federal Reserve System, H.6 Money Stock Measures), monthly, seasonally adjusted, billions of USD. Equities: Yahoo Finance daily closes of ^GSPC (S&P 500) and ^NDX (Nasdaq 100).',
  };
  if (sameData(OUT, data)) { console.log(`Unchanged: ${OUT} (M2 ${M.asOf}, equities ${data.asOf})`); return; }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data) + '\n');
  console.log(`Wrote ${OUT}: M2 ${M.vals.length} months ${M.first}..${M.asOf} (${M.vals[M.vals.length - 1]}), equities ${days.length} days ${days[0]}..${data.asOf}`);
}

async function main() {
  const res = await Promise.allSettled([macro(), mvrv(), etf()]);
  const bad = res.filter(r => r.status === 'rejected');
  bad.forEach(r => console.error(`::error title=Bitcoin charts data build::${r.reason.message}`));
  if (bad.length) process.exit(1);
}

main();
