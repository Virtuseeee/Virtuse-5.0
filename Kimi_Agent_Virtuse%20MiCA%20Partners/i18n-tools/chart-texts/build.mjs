#!/usr/bin/env node
/* Explanatory texts, history tables and FAQ below the charts on the German and Polish chart pages.
 *
 *   node i18n-tools/chart-texts/build.mjs                       all pages
 *   node i18n-tools/chart-texts/build.mjs btc-monthly-returns   one page (run it after a month closes)
 *   node i18n-tools/chart-texts/build.mjs --check               exit 1 when a page would change
 *
 * Texts: de.mjs, pl.mjs. Figures: facts.mjs, from data/*.json; the Fear & Greed history is a dated
 * snapshot (fng-snapshot.json). Edits the built page and its source in i18n-tools/legacy/src/ the same
 * way, because build_legacy.py no longer reproduces the committed pages. Idempotent.
 * de/btc-dominance.html is not here: its text was written by hand on 2026-11-02.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SITE } from './facts.mjs';
import * as de from './de.mjs';
import * as pl from './pl.mjs';

const check = process.argv.includes('--check');
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const START = '<!-- chart-texts:start -->', END = '<!-- chart-texts:end -->';
const BLOCK = /[ \t]*<!-- chart-texts:start -->[\s\S]*?<!-- chart-texts:end -->\n*/;
const LD = /<script type="application\/ld\+json" id="chart-faq-ld">[\s\S]*?<\/script>\n/;
const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
const CSS = '<style>.ct p{color:var(--muted);font-size:16px;line-height:1.7;max-width:760px;margin:0 0 16px}.ct p a{color:var(--text);text-decoration:underline;text-underline-offset:3px}.ct-t{overflow-x:auto;margin:8px 0 20px}.ct-t table{border-collapse:collapse;width:100%;font-size:14px;font-variant-numeric:tabular-nums}.ct-t caption{caption-side:top;text-align:left;color:var(--muted);font-size:13px;padding:0 0 8px}.ct-t th,.ct-t td{padding:10px 16px 10px 0;text-align:left;border-bottom:1px solid rgba(255,255,255,.12);color:var(--text)}.ct-t th{font-weight:600;color:var(--muted);font-size:13px}.ct-t.wide table{min-width:640px}</style>';

const table = t => `    <div class="ct-t${t.cols.length > 4 ? ' wide' : ''}" tabindex="0" role="region" aria-label="${attr(t.cap)}"><table>
      <caption>${t.cap}</caption>
      <thead><tr>${t.cols.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      <tbody>
${t.rows.map(r => `        <tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('\n')}
      </tbody>
    </table></div>`;

function block(c, L) {
  const out = c.sections.map(s => [`  <section id="${s.id}" class="ct">`,
    `    <div class="sec-head one"><div class="sec-copy"><h2>${s.h}</h2></div></div>`,
    ...s.p.map(p => `    <p>${p}</p>`), ...(s.table ? [table(s.table)] : []), ...(s.after || []).map(p => `    <p>${p}</p>`), '  </section>'].join('\n'));
  if (c.faq) out.push(['  <section id="faq" class="qa">',
    `    <div class="sec-head one"><div class="sec-copy"><h2>${L.faqTitle}</h2></div></div>`,
    ...c.faq.map(([q, a], i) => `    <details${i ? '' : ' open'}><summary>${q}</summary><p>${a}</p></details>`), '  </section>'].join('\n'));
  return `${START}\n${CSS}\n${out.join('\n\n')}\n${END}\n`;
}
const ld = faq => '<script type="application/ld+json" id="chart-faq-ld">\n' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) }, null, 2) + '\n</script>\n';

function sub(s, re, to, n, what) {
  let k = 0;
  const out = s.replace(re, (...a) => { k++; return to(...a); });
  if (k !== n) throw new Error(`${what}: ${k} matches, expected ${n}`);
  return out;
}

function apply(s, c, L, src, name) {
  if (c.title) {
    if (c.title.length > 60) throw new Error(name + ': title ' + c.title.length);
    s = sub(s, /<title>[^<]*<\/title>/, () => `<title>${c.title}</title>`, 1, name + ' title');
    s = sub(s, /(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (m, a) => a + attr(c.title), 2, name + ' og title');
  }
  if (c.desc) s = sub(s, /(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (m, a) => a + attr(c.desc), 3, name + ' descriptions');
  if (c.h1) s = sub(s, /<h1>[\s\S]*?<\/h1>/, () => `<h1>${src ? c.h1.replace('<span>', '<span class="highlight">') : c.h1}</h1>`, 1, name + ' h1');
  s = s.replace(LD, '').replace(BLOCK, '');
  const html = block(c, L);
  if (c.faq) {
    if (/<section id="faq"/.test(s)) throw new Error(name + ': the page already has a FAQ');
    s = sub(s, /<script type="application\/ld\+json" id="virtuse-ld">[\s\S]*?<\/script>\n/, m => m + ld(c.faq), 1, name + ' json-ld');
  }
  if (src) {
    if (!s.includes('<!-- V2:AFTER-LEGACY -->')) s = sub(s, /<!-- =+ NEWSLETTER =+ -->\n|<section class="newsletter">/, m => `<!-- V2:AFTER-LEGACY -->\n<!-- /V2:AFTER-LEGACY -->\n\n${m}`, 1, name + ' source slot');
    return s.replace('<!-- V2:AFTER-LEGACY -->\n', m => m + html);
  }
  return insertBuilt(s, html, name);
}
/** the first section after the .legacy wrapper that is not ours */
function insertBuilt(s, html, name) {
  const at = ['<section id="faq"', '<section id="brief"'].map(x => s.indexOf(x)).filter(i => i > 0).sort((a, b) => a - b)[0];
  if (at == null) throw new Error(name + ': no place for the text');
  const line = s.lastIndexOf('\n', at) + 1;
  return s.slice(0, line) + html + '\n' + s.slice(line);
}

let changed = 0, n = 0;
for (const [code, L] of [['de', de], ['pl', pl]]) {
  for (const page of Object.keys(L.pages)) {
    if (only.length && !only.includes(page)) continue;
    const c = L.pages[page]();
    for (const src of [false, true]) {
      const f = path.join(SITE, src ? 'i18n-tools/legacy/src' : '', code, page + '.html');
      const old = fs.readFileSync(f, 'utf8');
      const now = apply(old, c, L, src, `${code}/${page}${src ? ' (source)' : ''}`);
      n++;
      if (now !== old) { changed++; if (check) console.log('would change', path.relative(SITE, f)); else fs.writeFileSync(f, now); }
    }
  }
}
console.log(`chart texts: ${n} files, ${changed} ${check ? 'would change' : 'changed'}`);
if (check && changed) process.exit(1);
