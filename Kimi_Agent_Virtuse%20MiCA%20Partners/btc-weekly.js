/* Weekly Bitcoin closes and the 200-week moving average from our own daily file.
 *
 * Used by ma-200w.html and rainbow-chart.html (10 languages). The source is
 * data/realized-price.json (CoinMetrics PriceUSD, daily since 18 July 2010, rebuilt by the
 * "Asset returns" Action). It replaced a direct call to api.binance.com on 2026-12-30: Binance's
 * robots.txt blocks Googlebot, so Google saw an empty 200 WMA.
 *
 * A week closes on Sunday (UTC), like Binance's weekly candles. The current week is included with
 * its latest day, and marked `open`; the list of periods below the average uses closed weeks only.
 * i18n-tools/ma-200w/build.mjs runs this same file for the static HTML.
 * Bump ?v= on both pages after a change (files with ?v= are cached for a year).
 */
(function (root) {
  'use strict';
  var RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/realized-price.json';
  var LOCAL = '/data/realized-price.json';
  var DAY = 86400000;

  function valid(d) { return d && d.start && d.asOf && d.price && d.price.length > 2000; }

  function load() {
    function get(url) {
      return fetch(url, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (d) { if (!valid(d)) throw new Error('bad data'); return d; });
    }
    return get(RAW).catch(function () { return get(LOCAL); });
  }

  /** [{ts, price, open?}] one point per week, oldest first */
  function weekly(d) {
    var t0 = Date.parse(d.start + 'T00:00:00Z'), out = [];
    d.price.forEach(function (p, i) {
      var ts = t0 + i * DAY, sunday = new Date(ts).getUTCDay() === 0;
      if (sunday) out.push({ ts: ts, price: p });
      else if (i === d.price.length - 1) out.push({ ts: ts, price: p, open: true });
    });
    return out;
  }

  /** adds .wma (null for the first 199 weeks) */
  function withAverage(pts) {
    var sum = 0;
    return pts.map(function (s, i) {
      sum += s.price;
      if (i >= 200) sum -= pts[i - 200].price;
      return { ts: s.ts, price: s.price, open: s.open, wma: i >= 199 ? sum / 200 : null };
    });
  }

  /** runs of weekly closes below the average, newest first */
  function below(series) {
    var runs = [], cur = null;
    series.forEach(function (s) {
      if (s.wma == null || s.open) return;
      if (s.price < s.wma) {
        if (!cur) { cur = { from: s.ts, weeks: 0, min: Infinity }; runs.push(cur); }
        cur.weeks++; cur.to = s.ts; cur.min = Math.min(cur.min, s.price / s.wma); cur.ongoing = true;
      } else if (cur) { cur.ongoing = false; cur = null; }
    });
    return runs.reverse();
  }

  function lang() { return document.documentElement.lang || 'en'; }
  function mult(x, digits) {
    var n = digits || 2;
    return x.toLocaleString(lang(), { minimumFractionDigits: n, maximumFractionDigits: n }) + '×';
  }
  function date(ts) {
    return new Date(ts).toLocaleDateString(lang() === 'en' ? 'en-GB' : lang(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }

  /** refresh the static "as of" line and the table of periods below the average */
  function paint(d, series) {
    var asOf = document.getElementById('wmaAsOf');
    if (asOf) { asOf.textContent = date(Date.parse(d.asOf + 'T00:00:00Z')); asOf.setAttribute('datetime', d.asOf); }
    var body = document.getElementById('wmaRuns');
    if (!body || !series) return;
    var ongoing = body.getAttribute('data-ongoing');
    body.textContent = '';
    below(series).forEach(function (r) {
      var tr = document.createElement('tr');
      [date(r.from), r.ongoing ? ongoing : date(r.to), String(r.weeks), mult(r.min, 3)].forEach(function (v) {
        var td = document.createElement('td');
        td.textContent = v;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  var api = { load: load, weekly: weekly, withAverage: withAverage, below: below, mult: mult, paint: paint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VBWeekly = api;
})(typeof window !== 'undefined' ? window : this);
