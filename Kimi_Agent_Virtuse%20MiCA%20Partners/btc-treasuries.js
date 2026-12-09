/* Bitcoin Data: public companies holding Bitcoin (#treasuries).
   data/btc-treasuries.json is rebuilt daily by macro-build/build.mjs from
   CoinGecko's public-company treasury list. Read from GitHub first so the live
   site stays fresh without an upload; the site's copy is the fallback.
   Texts, locale and the local path come from the box's data-i18n (i18n-tools/bitcoin-data/build_bitcoin_data.py);
   without it the English defaults below apply. */
(function () {
  'use strict';
  var RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/btc-treasuries.json';
  var TOP = 25;
  var box = document.getElementById('treasuries');
  if (!box) return;
  var I = {
    locale: 'en-GB', pct: '%', local: 'data/btc-treasuries.json', big: null, src_one: 'Source', sources: 'Sources',
    tr_meta: '{n} public companies hold {btc} BTC, as of {d}. {src}. Holdings as the companies report them.',
    tr_more_all: 'Show all {n} companies', tr_more_top: 'Show top {n}', tr_none: 'No company matches.',
    tr_err: 'Treasury data is unavailable right now.'
  };
  try { var cfg = JSON.parse(box.getAttribute('data-i18n') || '{}'); for (var k in cfg) if (cfg[k] != null) I[k] = cfg[k]; } catch (e) {}
  var body = box.querySelector('tbody');
  var meta = box.querySelector('.tr-meta');
  var more = box.querySelector('.tr-more');
  var search = box.querySelector('.tr-search');
  var data = null;
  var showAll = false;

  function get(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function fmt(n, d, dmin) { return Number(n).toLocaleString(I.locale, { maximumFractionDigits: d || 0, minimumFractionDigits: dmin || 0 }); }
  // [after a decimal, 1, 2 to 4, 5 and more]
  function word(forms, r) { return r % 1 ? forms[0] : r === 1 ? forms[1] : r >= 2 && r <= 4 ? forms[2] : forms[3]; }
  function usd(n) {
    if (!n) return '–';
    if (I.big) {   // written out, the column header names the currency: "40,7 miliardy", "210 miliónov"
      if (n >= 1e9) { var b = Math.round(n / 1e8) / 10; return fmt(b, 1) + ' ' + word(I.big.bn, b); }
      if (n >= 1e6) { var m = Math.round(n / 1e6); return fmt(m) + ' ' + word(I.big.mn, m); }
      return fmt(n);
    }
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(0) + 'M';
    return '$' + fmt(n);
  }
  function cell(tr, text, cls) {
    var td = document.createElement('td');
    td.textContent = text;
    if (cls) td.className = cls;
    tr.appendChild(td);
  }
  function render() {
    if (!data) return;
    var q = (search && search.value || '').trim().toLowerCase();
    var rows = data.companies.map(function (c, i) { c.rank = i + 1; return c; });
    if (q) rows = rows.filter(function (c) { return (c.name + ' ' + c.symbol + ' ' + c.country).toLowerCase().indexOf(q) >= 0; });
    else if (!showAll) rows = rows.slice(0, TOP);
    body.textContent = '';
    rows.forEach(function (c) {
      var tr = document.createElement('tr');
      cell(tr, c.rank, 'tr-rank');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = c.name;
      tr.appendChild(th);
      cell(tr, c.symbol || '', 'tr-sym');
      cell(tr, c.country || '', 'tr-ctry');
      cell(tr, fmt(c.btc), 'tr-num');
      cell(tr, usd(c.usd), 'tr-num');
      cell(tr, c.pct_supply != null ? fmt(c.pct_supply, 3, 3) + I.pct : '–', 'tr-num');
      body.appendChild(tr);
    });
    if (!rows.length) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 7;
      td.textContent = I.tr_none;
      tr.appendChild(td);
      body.appendChild(tr);
    }
    if (more) {
      more.hidden = !!q || data.companies.length <= TOP;
      more.textContent = (showAll ? I.tr_more_top : I.tr_more_all).replace('{n}', showAll ? TOP : data.companies.length);
    }
  }
  // provider names the file's "source" field contains (never one it does not)
  function sourceText(d) {
    var src = String(d.source || ''), names = ['CoinGecko', 'CoinMetrics', 'Yahoo Finance'].filter(function (p) { return src.indexOf(p) >= 0; });
    return names.length ? (names.length > 1 ? I.sources : I.src_one) + ': ' + names.join(', ') : '';
  }
  function paint(d) {
    if (!d || !Array.isArray(d.companies) || !d.companies.length) return;
    data = d;
    if (meta) {
      var asOf = d.as_of ? new Date(d.as_of + 'T12:00:00Z').toLocaleDateString(I.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
      var t = I.tr_meta.replace('{n}', fmt(d.count)).replace('{btc}', fmt(d.total_btc)).replace('{d}', asOf).replace('{src}', sourceText(d));
      meta.textContent = t.replace(/\.\s*\./g, '.').replace(/\s+\./g, '.');
      if (window.VBFresh) VBFresh.show(meta, d.as_of, { lang: document.documentElement.lang || 'en' });
    }
    render();
  }
  if (more) more.addEventListener('click', function () { showAll = !showAll; render(); });
  if (search) search.addEventListener('input', render);
  get(RAW).catch(function () { return get(I.local); }).then(paint).catch(function () {
    if (meta) meta.textContent = I.tr_err;
  });
})();
