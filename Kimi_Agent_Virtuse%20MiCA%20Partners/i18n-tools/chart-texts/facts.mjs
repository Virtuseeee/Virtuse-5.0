/* Figures for the chart-page texts. Every number is computed here from the site's own data files with
 * the same rules as the charts (btc-weekly.js, btc-returns.js, the band formula of rainbow-chart.html). */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SITE = path.join(HERE, '..', '..');
const req = createRequire(import.meta.url);
const json = f => JSON.parse(fs.readFileSync(path.join(SITE, f), 'utf8'));

const W = req(path.join(SITE, 'btc-weekly.js'));
const all = W.withAverage(W.weekly(json('data/realized-price.json')));
/** closed weeks only (Sunday, UTC): the file's last point may be a running week */
const weeks = all.filter(w => new Date(w.ts).getUTCDay() === 0);
const year = w => new Date(w.ts).getUTCFullYear();

export function wma() {
  const s = weeks.filter(w => w.wma).map(w => ({ ...w, m: w.price / w.wma }));
  const max = (a, k) => a.reduce((x, y) => (y[k] > x[k] ? y : x));
  const min = (a, k) => a.reduce((x, y) => (y[k] < x[k] ? y : x));
  const falls = s.filter((w, i) => i && w.wma < s[i - 1].wma).length;
  if (falls) throw new Error('the 200-week average fell in ' + falls + ' weeks: rewrite the sentence that says it never did');
  const inYear = y => s.filter(w => year(w) === y);
  return { n: s.length, below: s.filter(w => w.m < 1).length, last: s[s.length - 1], peak: max(s, 'm'),
    peak21: max(inYear(2021), 'm'), peak25: max(inYear(2025), 'm'), low22: min(inYear(2022), 'm'),
    ends: [2016, 2018, 2020, 2022, 2024, 2025].map(y => { const a = inYear(y); return a[a.length - 1]; }) };
}

export function rainbow() {
  // same constants as the chart script on rainbow-chart.html
  const page = fs.readFileSync(path.join(SITE, 'de/rainbow-chart.html'), 'utf8');
  for (const c of ['A = 2.66167155005961', 'B = -17.9183761889864', 'BAND_LOG_LOW = -0.65', 'BAND_LOG_HIGH = 0.75', 'BAND_COUNT = 9'])
    if (!page.includes(c)) throw new Error('rainbow formula changed: ' + c);
  const base = t => 10 ** (2.66167155005961 * Math.log((t - Date.UTC(2009, 0, 9)) / 864e5) - 17.9183761889864);
  const edge = (t, k) => base(t) * 10 ** (-0.65 + k * 1.4 / 9);
  const band = w => Math.floor((Math.log10(w.price / base(w.ts)) + 0.65) / (1.4 / 9));
  const s = weeks.filter(w => w.ts >= Date.UTC(2011, 0, 1)).map(w => ({ ...w, k: band(w) }));
  const count = Array(9).fill(0);
  s.forEach(w => count[Math.max(0, Math.min(8, w.k))]++);
  const top = y => s.filter(w => year(w) === y).reduce((a, b) => (b.k > a.k || (b.k === a.k && b.price > a.price) ? b : a));
  const last = s[s.length - 1];
  if (last.k >= 0) throw new Error('the price is back inside the rainbow: rewrite the paragraph about the lower edge');
  return { n: s.length, count, under: s.filter(w => w.k < 0).length, underFrom: s.find(w => w.k < 0).ts, over: s.filter(w => w.k > 8).length,
    last, edge: edge(last.ts, 0), tops: [2011, 2013, 2017, 2021, 2025].map(y => ({ y, w: top(y) })) };
}

export function monthly() {
  const R = req(path.join(SITE, 'btc-returns.js'));
  const M = R.model(json('data/btc-monthly-returns.json'));
  const by = (k, d) => M.months.slice().sort((a, b) => d * (b[k] - a[k]))[0];
  const topPos = Math.max(...M.months.map(x => x.pos / x.n)), lowPos = Math.min(...M.months.map(x => x.pos / x.n));
  return { months: M.months, best: by('med', 1), worst: by('med', -1), bestAvg: by('avg', 1), worstAvg: by('avg', -1),
    most: M.months.filter(x => x.pos / x.n === topPos), least: M.months.filter(x => x.pos / x.n === lowPos),
    n: M.allN, pos: M.allPos, lastY: M.lastY, lastM: M.lastM,
    years: M.yearList.filter(y => !M.years[y].ytd && M.years[y].ret != null).map(y => ({ y, v: M.years[y].ret })) };
}

export function assets() {
  const d = json('data/asset-returns.json');
  const Y = d.years.map((y, i) => ({ y, i })).filter(x => x.y !== d.ytdYear);
  const row = t => d.rows.find(r => r.ticker === t);
  const rank = Y.map(({ y, i }) => {
    const r = d.rows.filter(x => x.returns[i] != null).sort((a, b) => b.returns[i] - a.returns[i]);
    return { y, first: r[0].ticker, last: r[r.length - 1].ticker, best: r[0].returns[i], btc: row('BTC').returns[i], n: r.length };
  });
  return { rank, from: Y[0].y, to: Y[Y.length - 1].y, n: d.rows.length,
    first: rank.filter(r => r.first === 'BTC').map(r => r.y), last: rank.filter(r => r.last === 'BTC').map(r => r.y) };
}

export const fng = () => JSON.parse(fs.readFileSync(path.join(HERE, 'fng-snapshot.json'), 'utf8'));
