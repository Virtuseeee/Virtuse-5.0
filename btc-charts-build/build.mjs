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
// Run: node btc-charts-build/build.mjs   Tests (offline): node --test btc-charts-build/build.test.mjs
import { writeFileSync, mkdirSync, existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-m2-equities.json');
const OUT_MVRV = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-mvrv.json');
const BTC_START = '2010-07-18';     // first day of data/realized-price.json
const OUT_ETF = join(ROOT, 'Kimi_Agent_Virtuse%20MiCA%20Partners', 'data', 'btc-etf.json');
const ETF_START = '2024-01-11';     // first trading day of the US spot Bitcoin ETFs
// BTC = Grayscale Bitcoin Mini Trust ETF (from 31 July 2024). GBTC traded before as a trust; only its days from ETF_START count.
export const ETFS = ['IBIT', 'FBTC', 'GBTC', 'ARKB', 'BITB', 'HODL', 'BRRR', 'EZBC', 'BTCO', 'BTCW', 'BTC'];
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

// ETF history rules (audits/data-freshness-2026-12-29.md). In December 2026 Yahoo began to return only
// the newest ARKB bars; the old rule (100 days or fail) then froze all 11 funds. Now the stored
// btc-etf.json is the base and the bars Yahoo returns are laid over it, by date and by fund:
//  - a stored value is replaced only by a real bar for the same day, never by "nothing returned";
//  - 0 = no usable bar (close or volume missing) for that fund on that trading day. It is never
//    estimated; the page gives the day no weight for that fund. A later run fills it if Yahoo does;
//  - a shortened history is accepted only when it starts no later than the first trading day after
//    the stored file ends, so no trading day is lost between the two;
//  - anything else (no stored history, a gap, dates going backwards, a fund with no recent bar,
//    values in another unit) throws, and the last good file stays in place.
const ETF_FIRST = { BTC: '2024-07-31' };   // first trading day where it is not ETF_START
const ETF_MIN_DAYS = 500;
const ETF_MAX_BEHIND = 3;                  // a fund's newest bar may trail the newest day by this many trading days
const ETF_MAX_HOLES = 5;                   // days a full Yahoo history may lack when nothing is stored

// Yahoo chart JSON -> { t, name, usd: Map(day -> close * volume in USD) }
export function parseEtf(symbol, j, nowMs = Date.now()) {
  const res = j.chart.result[0], q = res.indicators.quote[0], usd = new Map();
  if (res.meta.instrumentType !== 'ETF') throw new Error(`${symbol}: Yahoo lists it as ${res.meta.instrumentType}, not an ETF`);
  const now = new Date(nowMs), today = now.toISOString().slice(0, 10), open = now.getUTCHours() < 22;
  (res.timestamp || []).forEach((t, k) => {
    const d = new Date(t * 1000).toISOString().slice(0, 10);
    if (d >= ETF_START && q.close[k] > 0 && q.volume[k] > 0 && !(open && d >= today)) usd.set(d, q.close[k] * q.volume[k]);
  });
  if (!usd.size) throw new Error(`${symbol}: no usable days`);
  return { t: symbol, name: res.meta.longName || res.meta.shortName || symbol, usd };
}

// Fetched funds + the stored file (or null) -> { asOf, days, funds, notes }. Throws when they do not fit.
export function mergeEtf(fetched, stored) {
  const old = new Map();   // ticker -> Map(day -> stored value, millions of USD)
  const usable = stored && Array.isArray(stored.days) && stored.days.length && Array.isArray(stored.funds);
  if (usable) for (const f of stored.funds) {
    if (!Array.isArray(f.usd) || f.usd.length !== stored.days.length) throw new Error(`stored ETF file: ${f.t} has ${f.usd && f.usd.length} values for ${stored.days.length} days`);
    old.set(f.t, new Map(stored.days.map((d, i) => [d, f.usd[i]]).filter(r => r[1] > 0)));
  }
  const storedEnd = usable ? stored.days[stored.days.length - 1] : null;
  const fresh = [...new Set(fetched.flatMap(f => [...f.usd.keys()]))].sort();
  if (storedEnd && fresh[fresh.length - 1] < storedEnd) throw new Error(`ETFs: newest day ${fresh[fresh.length - 1]} is before the stored ${storedEnd}`);
  const days = [...new Set([...(usable ? stored.days : []), ...fresh])].sort();
  if (days[0] !== ETF_START || days.length < ETF_MIN_DAYS) throw new Error(`ETFs: ${days.length} days from ${days[0]}`);
  const notes = [];
  const funds = fetched.map(f => {
    const start = ETF_FIRST[f.t] || ETF_START, got = [...f.usd.keys()].sort(), base = old.get(f.t);
    const val = new Map(got.map(d => [d, +(f.usd.get(d) / 1e6).toPrecision(5)]));   // millions of USD
    if (got[0] > start) {
      if (!base || !base.size) throw new Error(`${f.t}: only ${got.length} days from ${got[0]} and no stored history`);
      const lost = days.filter(d => d > storedEnd && d < got[0]);
      if (lost.length) throw new Error(`${f.t}: Yahoo starts on ${got[0]}, the stored history ends on ${storedEnd}; ${lost.length} trading day(s) missing in between`);
      notes.push(`${f.t}: Yahoo returned only ${got.length} days from ${got[0]}; earlier days kept from the stored file`);
    }
    if (base) {
      const ratio = got.filter(d => base.get(d) > 0).map(d => val.get(d) / base.get(d)).sort((x, y) => x - y);
      const mid = ratio[ratio.length >> 1];
      if (ratio.length >= 5 && !(mid > 0.9 && mid < 1.1)) throw new Error(`${f.t}: new values are ${mid.toFixed(2)} times the stored ones on the same days`);
    }
    const all = new Map([...(base || []), ...val]);
    const usd = days.map(d => all.get(d) || 0);
    const holes = days.filter((d, i) => d >= start && !usd[i]);
    if (!base && holes.length > ETF_MAX_HOLES) throw new Error(`${f.t}: ${holes.length} days missing and no stored history`);
    if (days.slice(-1 - ETF_MAX_BEHIND).every(d => !all.has(d))) throw new Error(`${f.t}: no usable bar in the last ${ETF_MAX_BEHIND + 1} trading days`);
    if (holes.length) notes.push(`${f.t}: no usable bar on ${holes.length > 6 ? `${holes.length} days` : holes.join(', ')} (stored as 0)`);
    return { t: f.t, name: f.name, usd };
  });
  return { asOf: days[days.length - 1], days, funds, notes };
}

function readStoredEtf(path) {
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

export async function etf({ out = OUT_ETF, fetchJson = u => get(u, 'json'), now = Date.now() } = {}) {
  const p1 = Math.floor(Date.parse(ETF_START + 'T00:00:00Z') / 1000), p2 = Math.floor(now / 1000) + 86400, F = [];
  for (const s of ETFS) {   // one at a time: Yahoo throttles bursts
    F.push(parseEtf(s, await fetchJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?period1=${p1}&period2=${p2}&interval=1d`), now));
  }
  const { asOf, days, funds, notes } = mergeEtf(F, readStoredEtf(out));
  notes.forEach(n => console.log(`::notice title=Bitcoin ETF data::${n}`));
  const data = {
    generated: new Date(now).toISOString(), asOf, days, funds,
    source: 'Yahoo Finance: daily share volume * closing price of each US spot Bitcoin ETF, in millions of USD.',
  };
  if (sameData(out, data)) { console.log(`Unchanged: ${out} (as of ${data.asOf})`); return; }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data) + '\n');
  console.log(`Wrote ${out}: ${funds.length} funds, ${days.length} days ${days[0]}..${data.asOf}`);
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

// run only as a script, so the tests can import the functions above
if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) main();
