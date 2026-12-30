#!/usr/bin/env node
/* 200-week moving average and Rainbow Chart: our own data, a value in the HTML, true texts.
 *
 *   node i18n-tools/ma-200w/build.mjs           update 20 pages and their legacy/src copies
 *   node i18n-tools/ma-200w/build.mjs --check   exit 1 when a page would change (texts, script, markup;
 *                                               the dated figures are not compared, they age every day)
 *
 * Texts: i18n-tools/data/wma200.json (10 languages). Figures: data/realized-price.json through
 * /btc-weekly.js, the same file the browser runs, so static and live numbers follow one rule.
 * The static figures carry their date and are the fallback for readers without JavaScript; the browser
 * replaces them from the daily file on GitHub. Run this before a deploy to refresh them.
 * It edits the built page and the source in i18n-tools/legacy/src/ the same way, because
 * build_legacy.py no longer reproduces the committed pages. Idempotent.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, '..', '..');
const V = '1'; // ?v= of btc-weekly.js
const LANGS = ['en', 'sk', 'cs', 'de', 'fr', 'es', 'pl', 'hu', 'uk', 'ru'];
const T = JSON.parse(fs.readFileSync(path.join(SITE, 'i18n-tools/data/wma200.json'), 'utf8'));
const W = createRequire(import.meta.url)(path.join(SITE, 'btc-weekly.js'));
const data = JSON.parse(fs.readFileSync(path.join(SITE, 'data/realized-price.json'), 'utf8'));
const series = W.withAverage(W.weekly(data));
const last = series[series.length - 1];
const LIB = `<script src="/btc-weekly.js?v=${V}"></script>\n`;

const loc = L => (L === 'en' ? 'en-GB' : L);
const date = (ts, L) => new Date(ts).toLocaleDateString(loc(L), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const mult = (x, L, d = 2) => x.toLocaleString(L, { minimumFractionDigits: d, maximumFractionDigits: d }) + '×';
const attr = s => s.replace(/&nbsp;/g, ' ').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const q = s => JSON.stringify(s);

/** replace exactly n matches, or stop: a page whose markup moved must not be half-edited */
function sub(s, re, fn, n, what) {
  let k = 0;
  const out = s.replace(re, (...a) => { k++; return typeof fn === 'function' ? fn(...a) : fn; });
  if (k !== n) throw new Error(`${what}: ${k} matches, expected ${n}`);
  return out;
}

const csp = s => s.replace(/(<meta http-equiv="Content-Security-Policy" content="[^"]*connect-src 'self')([^;"]*)/, (m, a, rest) =>
  a + ' https://raw.githubusercontent.com' + rest.replace(/ https:\/\/(api\.binance\.com|raw\.githubusercontent\.com)/g, ''));
const addLib = s => {
  s = s.replace(/<script src="\/btc-weekly\.js[^>]*><\/script>\n/, '');
  const at = s.lastIndexOf('<script>', s.indexOf("getElementById('statusPrice')"));
  if (at < 0) throw new Error('chart script not found');
  return s.slice(0, at) + LIB + s.slice(at);
};
/** the interpolated 2011-2017 seed is not needed: the daily file starts in July 2010 */
const dropSeed = s => s.replace(/[ \t]*\/\/[^\n]*2011[^\n]*\n[ \t]*var EARLY = \[[\s\S]*?\n[ \t]*\](?:\.map\([\s\S]*?\n[ \t]*\}\))?;?[\s\S]*?(?=\n[ \t]*(?:\/\/ Interpolate|var series|function monthlyToWeekly))/, '');

function wma(s, L) {
  const t = T[L];
  const usd = /NumberFormat\('([^']+)'/.exec(s.slice(s.indexOf('function fmtUsd')))[1];
  const money = n => new Intl.NumberFormat(usd, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  const m = last.price / last.wma;
  const zone = t.zones[m < 1 ? 0 : m < 1.6 ? 1 : m < 3 ? 2 : m < 5 ? 3 : 4];

  s = sub(s, /(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (x, a) => a + attr(t.desc), 3, 'descriptions');
  s = sub(s, /(<p class="(?:hero-desc|sp-lead)">)[\s\S]*?(<\/p>)/, (x, a, b) => a + t.lead + b, 1, 'lead');
  s = sub(s, /(id="statusPrice"[^>]*>)[^<]*/, (x, a) => a + money(last.price), 1, 'price');
  s = sub(s, /(id="statusWma"[^>]*>)[^<]*/, (x, a) => a + money(last.wma), 1, 'average');
  s = sub(s, /(<div class="band-chip" id="bandChip"[^>]*>)[^<]*/, (x, a) => a + mult(m, L) + ' · ' + zone, 1, 'chip');
  s = sub(s, /<div class="status-note">[\s\S]*?<\/div>/, () =>
    `<div class="status-note">${t.note} ${t.asof} <time id="wmaAsOf" datetime="${data.asOf}">${date(Date.parse(data.asOf + 'T00:00:00Z'), L)}</time>${/\.$/.test(date(0, L)) ? '' : '.'}</div>`, 1, 'note');
  const src = `<!-- wma-src:start -->${t.src}<!-- wma-src:end -->`;
  s = s.includes('<!-- wma-src:start -->')
    ? s.replace(/<!-- wma-src:start -->[\s\S]*?<!-- wma-src:end -->/, () => src)
    : sub(s, /(<div class="chart-note">\s*)[\s\S]*?2015[\s\S]*?2022[^.]*\./, (x, a) => a + src, 1, 'chart note');

  const rows = W.below(series).map(r =>
    `        <tr><td>${date(r.from, L)}</td><td>${r.ongoing ? t.ongoing : date(r.to, L)}</td><td>${r.weeks}</td><td>${mult(r.min, L, 3)}</td></tr>`).join('\n');
  const table = `<!-- wma-runs:start -->
<section class="legend-section" id="below-average">
  <h2 style="font-size:22px;line-height:1.3;margin:0 0 8px;color:var(--text)">${t.h}</h2>
  <p style="margin:0 0 16px;color:var(--text-muted);font-size:15px;line-height:1.6">${t.p}</p>
  <div style="overflow-x:auto" tabindex="0" role="region" aria-label="${attr(t.h)}">
    <table class="wma-runs">
      <thead><tr>${t.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      <tbody id="wmaRuns" data-ongoing="${attr(t.ongoing)}">
${rows}
      </tbody>
    </table>
  </div>
  <style>.wma-runs{border-collapse:collapse;width:100%;min-width:560px;font-size:14px;font-variant-numeric:tabular-nums}.wma-runs th,.wma-runs td{padding:10px 12px 10px 0;text-align:left;border-bottom:1px solid var(--border-hover);color:var(--text)}.wma-runs th{font-weight:600;color:var(--text-muted);font-size:13px;vertical-align:bottom}</style>
</section>
<!-- wma-runs:end -->`;
  s = s.replace(/\n*<!-- wma-runs:start -->[\s\S]*?<!-- wma-runs:end -->/, '');
  s = sub(s, /<section class="legend-section">[\s\S]*?<\/section>/, x => x + '\n\n' + table, 1, 'legend section');

  // ---- chart script
  s = dropSeed(s);
  s = s.replace(/\n[ \t]*var WEEK = 7[^\n]*\n/, '\n');
  s = s.replace(/\n[ \t]*\/\/ Interpolate[^\n]*\n[ \t]*function monthlyToWeekly[\s\S]*?\n  \}\n/, '\n');
  s = s.replace(/var weekly = monthlyToWeekly\(EARLY\);[^\n]*/, 'var weekly = [];   // filled by loadWeekly()');
  s = s.replace(/function buildSeries\(\) \{\n[\s\S]*?\n  \}\n/, 'function buildSeries() { series = VBWeekly.withAverage(weekly); }\n');
  let z = 0;
  s = sub(s, /function zoneFor\(mult\) \{[\s\S]*?\n  \}/, x => x.replace(/label: (?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, l => (z++ === 0 ? l : 'label: ' + q(t.zones[z - 2]))), 1, 'zones');
  if (z !== 6) throw new Error('zones: ' + z);
  let g = 0;
  s = sub(s, /\/\/ Legend\n[\s\S]*?\.forEach\(/, x => x.replace(/label: (?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g, l => (g++ === 0 ? l.replace(' — ', ': ') : 'label: ' + q(t.legend[g - 2]))), 1, 'legend');
  if (g !== 4) throw new Error('legend: ' + g);
  s = s.replace(/mult\.toFixed\(2\)(?:\.replace\('\.', ','\))? \+ '× · '/, "VBWeekly.mult(mult) + ' · '");
  s = s.replace(/mult\.toFixed\(2\)(?:\.replace\('\.', ','\))? \+ (?:'(?:[^'\\]|\\.)*'|"[^"]*");/, () => `VBWeekly.mult(mult) + ${q(' ' + t.tip)};`);
  s = s.replace(/if \(!live\) \{\n[ \t]*\/\/ No live[\s\S]*?return;\n[ \t]*\}/, 'if (!live) return;   // the dated figures in the HTML stay until the daily file is here');
  s = s.replace(/\/\/ Live weekly series only:[^\n]*/, '// true once the daily file has loaded; until then the page shows the dated figures from the HTML');
  s = s.replace(/[ \t]*\/\/ Weekly candles since 2017 from Binance[^\n]*\n[ \t]*fetch\('https:\/\/api\.binance\.com[\s\S]*?live = true;\n[ \t]*buildSeries\(\);/,
    `    VBWeekly.load()
      .then(function (d) {
        weekly = VBWeekly.weekly(d);
        live = true;
        buildSeries();
        VBWeekly.paint(d, series);`);
  s = s.replace(/('use strict';)\n\s*\n(\s*var weekly)/, (x, a, b) => a + '\n\n' + b.replace(/^\s*/, '  '));
  s = csp(addLib(s));
  if (/binance|EARLY|monthlyToWeekly/i.test(s)) throw new Error('left over: ' + /.{30}(?:binance|EARLY|monthlyToWeekly).{30}/i.exec(s)[0]);
  return s;
}

function rainbow(s, L) {
  const t = T[L];
  if (!s.includes(t.rainbow)) s = sub(s, /[^.>]*Binance[^.]*\./, () => ' ' + t.rainbow, 1, 'rainbow note');
  s = dropSeed(s);
  s = s.replace(/var series = EARLY\.slice\(\);/, 'var series = [];');
  s = s.replace(/[ \t]*\/\/ Weekly candles since 2017 from Binance[^\n]*\n[ \t]*fetch\('https:\/\/api\.binance\.com[\s\S]*?\.catch\(function \(\) \{ draw\(\); \}\);/,
    `  // Weekly closes from our own daily file (btc-weekly.js); the axis starts in 2011
  VBWeekly.load()
    .then(function (d) {
      series = VBWeekly.weekly(d).filter(function (s) { return s.ts >= Date.UTC(2011, 0, 1); });
      if (currentPrice) series.push({ ts: Date.now(), price: currentPrice });
      draw();
    })
    .catch(function () { draw(); });`);
  s = csp(addLib(s));
  if (/binance|EARLY/i.test(s)) throw new Error('left over: ' + /.{30}(?:binance|EARLY).{30}/i.exec(s)[0]);
  return s;
}

const check = process.argv.includes('--check');
/** without the figures that change every day */
const undated = s => s.replace(/<tbody id="wmaRuns"[\s\S]*?<\/tbody>/, '').replace(/(id="(?:statusPrice|statusWma|bandChip|wmaAsOf)"[^>]*>)[^<]*/g, '$1').replace(/datetime="[^"]*"/, '');
let changed = 0, n = 0;
for (const [page, fn] of [['ma-200w.html', wma], ['rainbow-chart.html', rainbow]]) {
  for (const L of LANGS) {
    for (const f of [path.join(SITE, L === 'en' ? '' : L, page), path.join(SITE, 'i18n-tools/legacy/src', L, page)]) {
      const old = fs.readFileSync(f, 'utf8');
      let next;
      try { next = fn(old, L); } catch (e) { throw new Error(`${path.relative(SITE, f)}: ${e.message}`); }
      n++;
      if (check ? undated(next) !== undated(old) : next !== old) {
        changed++;
        if (check) console.log('would change', path.relative(SITE, f)); else fs.writeFileSync(f, next);
      }
    }
  }
}
console.log(`${changed} of ${n} files ${check ? 'need a change' : 'changed'}; data as of ${data.asOf}: price ${last.price}, 200 WMA ${Math.round(last.wma)}, ${(last.price / last.wma).toFixed(3)}×`);
if (check && changed) process.exit(1);
