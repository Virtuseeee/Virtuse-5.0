// Daily data freshness check (audits/data-freshness-2026-11-26.md, bod 3; limits and the
// newer files: audits/data-freshness-2026-12-29.md).
// Used twice: by the Worker cron (handler.js) and by the GitHub Action
// (.github/workflows/data-freshness.yml via scripts/data-freshness.mjs).
// It only reads. `fetchImpl` and `now` are parameters, so tests need no network.
//
// Returns { problems, notes }:
//  - problems: readable sentences; any problem = alert (email / red Action run);
//  - notes: informative lines, never an alert on their own.
//
// What it compares:
//  1. every daily data file on GitHub main (the source the pages read first) must not be
//     older than its limit in DAILY_FILES. This list is the one place for the limits; a
//     test fails when a workflow publishes a data file that is not here or in NOT_DAILY;
//  2. the copy on virtuse.com/data/ against main. Ras chose option C (2026-11-26): nothing
//     reads that copy any more except a page's last-resort fallback, so it is only "last
//     deployed" and a lag is a note. With checkProdCopy (CHECK_PROD_COPY) a lag over
//     PROD_LAG_MAX_DAYS is a problem again, for a future option A or B;
//  3. the Pulse (Worker /pulse.json or KV): brief-health's rule, measured at the latest
//     06:40 UTC (the cron time) and not at "now", so a run later in the day does not fail
//     on a Pulse that arrived on time;
//  4. the Pulse fallback news/news-pulse.json on virtuse.com: a note when older
//     than PULSE_FALLBACK_NOTE_DAYS;
//  5. funds-vs-bitcoin.json (built by hand from the weekly ADSS report): a problem above
//     FUNDS_MAX_AGE_DAYS. Its page reads the server copy, so a copy behind main is a note;
//  6. the Virtuse CFO prices (cfo-app/public/prices.json, written by cfo-prices.yml): the ECB
//     rates and every instrument by its own date. `builtAt` says nothing: the builder keeps
//     the last known price when Yahoo fails and still writes a new builtAt.

import { pulseProblems } from '../brief-health/checks.js';

export const SOURCE_MAX_AGE_DAYS = 2;
// US market series: closes stop for weekends and holidays, and scheduled Actions run hours late.
export const MARKET_MAX_AGE_DAYS = 5;
// US M2 is dated by the first day of its month. The Federal Reserve publishes month M on the
// fourth Tuesday of month M+1 (H.6; federalreserve.gov/newsevents/2027-september.htm and the
// other 2027 months), so just before a release the newest value is up to 89 days old (1 July
// on 28 September 2027). 92 leaves three days for a late Action.
export const M2_MAX_AGE_DAYS = 92;
export const FUNDS_MAX_AGE_DAYS = 14;
export const PROD_LAG_MAX_DAYS = 2;
export const PULSE_FALLBACK_NOTE_DAYS = 7;

export const RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/';
export const PROD = 'https://virtuse.com/data/';
export const PULSE_URL = 'https://virtuse-newsletter.virtuse-ai.workers.dev/pulse.json';
export const CFO_PRICES_URL = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/cfo-app/public/prices.json';
export const PULSE_FALLBACK_URL = 'https://virtuse.com/news/news-pulse.json';

// The daily files written by asset-returns.yml and commodities.yml, and the date field
// each page shows as "Data as of". macro.json has no asOf: its generated date is used.
//   max      alert above this many days (default SOURCE_MAX_AGE_DAYS)
//   closed   market data that may stand still while the Action works: `generated` must be
//            fresh (SOURCE_MAX_AGE_DAYS); the date above that is a note up to `closed` days
//   nested   a second series in the same file with its own date and limit
// Page notices (VBFresh in data-freshness.js): 3 days; 5 for the ETF and equities charts; 14 for funds.
export const DAILY_FILES = [
  { file: 'asset-returns.json', fields: ['asOf'] },
  { file: 'bitcoin-vs-commodities.json', fields: ['asOf'], closed: MARKET_MAX_AGE_DAYS },
  { file: 'btc-monthly-returns.json', fields: ['asOf'] },
  { file: 'btc-treasuries.json', fields: ['as_of', 'asOf'] },
  { file: 'macro.json', fields: ['generated'] },
  { file: 'realized-price.json', fields: ['asOf'] },
  { file: 'btc-mvrv.json', fields: ['asOf'] },
  { file: 'btc-m2-equities.json', fields: ['asOf'], max: MARKET_MAX_AGE_DAYS, nested: { key: 'm2', label: 'US M2', max: M2_MAX_AGE_DAYS } },
  { file: 'btc-etf.json', fields: ['asOf'], max: MARKET_MAX_AGE_DAYS },
];
// Files in data/ that a workflow may publish without an age check: { 'file.json': 'reason' }.
export const NOT_DAILY = {};
// The CFO app's price file: not in data/ and with its own shape, checked by cfoPrices().
export const CFO_PRICES_FILE = 'prices.json';
const FUNDS = { file: 'funds-vs-bitcoin.json', fields: ['asOf'] };

const DAY = 864e5;
const PULSE_DUE_UTC_MIN = 6 * 60 + 40; // 06:40 UTC, the cron (wrangler.toml)

// The latest 06:40 UTC at or before `now`.
export function pulseReference(now) {
  const d = new Date(now);
  const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + PULSE_DUE_UTC_MIN * 6e4;
  return t <= now ? t : t - DAY;
}
const UA = { 'User-Agent': 'virtuse-data-freshness', Accept: 'application/json' };

// Today's calendar date in Bratislava (YYYY-MM-DD), the same zone news.js uses.
export function bratislavaDay(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}

// The data date of a file: the first field that holds a date, cut to YYYY-MM-DD.
export function dataDay(doc, fields) {
  for (const f of fields) {
    const v = doc?.[f];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) && Number.isFinite(Date.parse(v.slice(0, 10)))) return { field: f, day: v.slice(0, 10) };
  }
  return null;
}

// Whole calendar days from `from` to `to` (both YYYY-MM-DD).
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

async function getJson(fetchImpl, url) {
  const res = await fetchImpl(url, { headers: UA });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function readDay(fetchImpl, base, spec) {
  try {
    const d = await getJson(fetchImpl, base + spec.file);
    const got = dataDay(d, spec.fields);
    if (!got) return { error: `has no readable "${spec.fields[0]}" date` };
    return { ...got, doc: d };
  } catch (e) {
    return { error: `could not be read (${e.message})` };
  }
}

// One daily file on GitHub main against its limit.
function sourceAge(spec, src, today, problems, notes) {
  const age = daysBetween(src.day, today);
  const max = spec.max ?? SOURCE_MAX_AGE_DAYS;
  const built = dataDay(src.doc, ['generated']);
  const builtAge = built ? daysBetween(built.day, today) : null;
  const is = `Source: ${spec.file} on GitHub main is from ${src.day} (${age} days old, limit`;
  const why = builtAge !== null && builtAge <= SOURCE_MAX_AGE_DAYS
    ? `the file was written on ${built.day}, but its source has no newer data`
    : 'the daily data Action is not updating it';
  if (spec.closed) {
    if (!built) problems.push(`Source: ${spec.file} on GitHub main has no readable "generated" date.`);
    else if (builtAge > SOURCE_MAX_AGE_DAYS) problems.push(`Source: ${spec.file} on GitHub main was last written on ${built.day} (${builtAge} days ago, limit ${SOURCE_MAX_AGE_DAYS}); the daily data Action is not updating it.`);
    else if (age > spec.closed) problems.push(`${is} ${spec.closed}); ${why}.`);
    else if (age > max) notes.push(`Source: ${spec.file} was written on ${built.day} with market data from ${src.day} (${age} days old): normal over a weekend or a market holiday, an alert above ${spec.closed} days.`);
  } else if (age > max) problems.push(`${is} ${max}); ${why}.`);

  if (spec.nested) {
    const { key, label, max: limit } = spec.nested;
    const inner = dataDay(src.doc[key], ['asOf']);
    if (!inner) problems.push(`Source: ${label} in ${spec.file} on GitHub main has no readable "${key}.asOf" date.`);
    else {
      const old = daysBetween(inner.day, today);
      if (old > limit) problems.push(`Source: ${label} in ${spec.file} on GitHub main is from ${inner.day} (${old} days old, limit ${limit}); the monthly update did not arrive.`);
    }
  }
}

// The CFO price file: one problem for the ECB rates, one for all instruments that are too old.
async function cfoPrices(fetchImpl, today, problems) {
  const name = `CFO prices: ${CFO_PRICES_FILE} on GitHub main`;
  let doc;
  try {
    doc = await getJson(fetchImpl, CFO_PRICES_URL);
  } catch (e) {
    problems.push(`${name} could not be read (${e.message}).`);
    return;
  }
  const fx = dataDay(doc?.fx, ['date']);
  if (!fx) problems.push(`${name} has no readable "fx.date".`);
  else {
    const age = daysBetween(fx.day, today);
    if (age > MARKET_MAX_AGE_DAYS) problems.push(`${name} has ECB rates from ${fx.day} (${age} days old, limit ${MARKET_MAX_AGE_DAYS}).`);
  }
  const list = doc?.prices?.instruments;
  if (!Array.isArray(list) || !list.length) {
    problems.push(`${name} has no instruments.`);
    return;
  }
  const old = [];
  for (const i of list) {
    const got = dataDay(i, ['date']);
    if (!got) old.push(`${i?.id} (no date)`);
    else if (daysBetween(got.day, today) > MARKET_MAX_AGE_DAYS) old.push(`${i.id} (${got.day})`);
  }
  if (old.length) problems.push(`${name} has ${old.length} of ${list.length} prices older than ${MARKET_MAX_AGE_DAYS} days: ${old.join(', ')}; the CFO app still counts with them.`);
}

export async function dataFreshnessProblems({ fetchImpl, now, checkProdCopy = false, pulseRaw } = {}) {
  const today = bratislavaDay(now);
  const problems = [];
  const notes = [];

  // 1 + 2: daily files, source on GitHub, then the production copy.
  const lagging = [];
  for (const spec of DAILY_FILES) {
    const src = await readDay(fetchImpl, RAW, spec);
    if (src.error) {
      problems.push(`Source: ${spec.file} on GitHub main ${src.error}.`);
      continue;
    }
    sourceAge(spec, src, today, problems, notes);
    const prod = await readDay(fetchImpl, PROD, spec);
    if (prod.error) {
      if (checkProdCopy) problems.push(`Production copy: virtuse.com/data/${spec.file} ${prod.error}.`);
      else lagging.push(`${spec.file} ${prod.error}`);
      continue;
    }
    const lag = daysBetween(prod.day, src.day);
    if (lag <= PROD_LAG_MAX_DAYS) continue;
    if (checkProdCopy) {
      problems.push(`Production copy: virtuse.com/data/${spec.file} is from ${prod.day}, ${lag} days behind GitHub main (${src.day}); pages that fall back to it show old numbers.`);
    } else lagging.push(`${spec.file} ${lag} days`);
  }
  if (lagging.length) {
    notes.push(`Production copies (last deploy; read only when GitHub is down, and the page then shows their date): ${lagging.join(', ')} behind GitHub main.`);
  }

  // 3: Pulse. The Worker cron passes the KV value; the Action passes nothing and reads the Worker.
  let raw = pulseRaw;
  if (raw === undefined) {
    try {
      const res = await fetchImpl(PULSE_URL, { headers: UA });
      raw = res.ok ? await res.text() : null;
      if (!res.ok) problems.push(`Pulse: ${PULSE_URL} answers HTTP ${res.status}.`);
    } catch (e) {
      raw = null;
      problems.push(`Pulse: ${PULSE_URL} could not be read (${e.message}).`);
    }
  }
  if (raw !== null || pulseRaw !== undefined) {
    const ref = pulseReference(now);
    let updated = '';
    try { updated = JSON.parse(raw)?.updated || ''; } catch { /* pulseProblems reports it */ }
    for (const p of pulseProblems(raw, ref)) {
      problems.push(p.startsWith('Pulse: last published')
        ? `Pulse: last published ${updated}; the ${new Date(ref).toISOString().slice(0, 10)} publish had not arrived by 06:40 UTC.`
        : p);
    }
  }

  // 4: Pulse fallback on the server (used when the Worker does not answer within 3 s).
  try {
    const d = await getJson(fetchImpl, PULSE_FALLBACK_URL);
    const got = dataDay(d, ['updated']);
    if (!got) notes.push('Pulse fallback: news/news-pulse.json has no readable "updated".');
    else {
      const age = daysBetween(got.day, today);
      if (age > PULSE_FALLBACK_NOTE_DAYS) notes.push(`Pulse fallback: news/news-pulse.json is from ${got.day} (${age} days old); the Brief shows it only when the Worker does not answer.`);
    }
  } catch (e) {
    notes.push(`Pulse fallback: news/news-pulse.json could not be read (${e.message}).`);
  }

  // 5: funds-vs-bitcoin.json, built by hand (funds-build/build.py) and deployed with its two pages.
  const funds = await readDay(fetchImpl, RAW, FUNDS);
  if (funds.error) problems.push(`Funds: ${FUNDS.file} on GitHub main ${funds.error}.`);
  else {
    const age = daysBetween(funds.day, today);
    const text = `Funds: ${FUNDS.file} on GitHub main has data as of ${funds.day} (${age} days old, limit ${FUNDS_MAX_AGE_DAYS})`;
    if (age > FUNDS_MAX_AGE_DAYS) problems.push(`${text}; rebuild it by hand from the weekly ADSS report (funds-build/build.py) and deploy it with its two pages.`);
    else notes.push(`${text}; built by hand from the weekly ADSS report.`);
    const live = await readDay(fetchImpl, PROD, FUNDS);
    if (live.error) notes.push(`Funds: the copy the page reads, virtuse.com/data/${FUNDS.file}, ${live.error}.`);
    else if (live.day < funds.day) notes.push(`Funds: the page reads virtuse.com/data/${FUNDS.file}, which is still from ${live.day}; the newer file on GitHub main is waiting for a deploy.`);
  }

  // 6: Virtuse CFO prices.
  await cfoPrices(fetchImpl, today, problems);

  return { problems, notes };
}
