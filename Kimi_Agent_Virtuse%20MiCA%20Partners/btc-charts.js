/* Bitcoin Data chart pages built from the daily price (EN + SK):
   ma (50/200-day averages), ma50w (50-week average), rsi (daily RSI 14), dsa (days since the all-time high), bear (drawdowns compared),
   qr (quarterly returns), sharpe (rolling Sharpe ratio), m2 (price and the US M2 money stock),
   corr (rolling correlation with the S&P 500 and the Nasdaq 100), mvrv (MVRV Z-score),
   etf (volume-weighted average price of US spot ETF trading).
   Data: data/realized-price.json {asOf, start, price[]}, one USD close per day from `start` (CoinMetrics PriceUSD;
   realized-build/build.mjs). GitHub raw first, then the local copy.
   m2 and corr also load data/btc-m2-equities.json {m2: {first, asOf, vals[]}, eq: {days[], spx[], ndx[]}}
   (btc-charts-build/build.mjs; cfg raw2/local2), kept on the data object as `x` and joined by date.
   mvrv loads data/btc-mvrv.json {start, mcap[]} (daily market cap, millions of USD) the same way,
   etf loads data/btc-etf.json {days[], funds: [{t, name, usd[]}]} (daily dollar volume per fund, millions of USD).
   One file for both sides, like dca-calc.js: i18n-tools/btc-charts/build_charts.py runs parts() in Node to pre-fill the
   tiles and tables, the browser runs it again on the live file and draws the chart.
   Strings: #bc-i18n ("c_*" keys), config: #bc-cfg {chart, lang, locale, pctSpace, raw, local, asOf}. */
(function () {
  'use strict';
  var DAY = 864e5, I = {}, CFG = {}, LOC = 'en-US';
  var COL = { price: '#f7931a', blue: '#5faede', purple: '#a78bfa', teal: '#2dd4bf', pink: '#f472b6', yellow: '#f2c94c', indigo: '#818cf8', green: '#3fb950', red: '#f85149', grey: '#8b949e' };
  var EP_COL = [COL.grey, COL.indigo, COL.blue, COL.teal, COL.yellow, COL.pink, COL.purple, COL.green];
  var BEAR = 0.5;   // an episode counts when the close fell at least this far below the previous all-time high

  // ---------- formatting ----------
  function nf(v, d) { return new Intl.NumberFormat(LOC, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v); }
  function money(v) { var d = v < 10 ? 2 : 0, s = nf(v, d); return CFG.lang === 'en' ? '$' + s : s + ' $'; }
  function pct(v, d) { return nf(v * 100, d == null ? 1 : d) + (CFG.pctSpace ? ' %' : '%'); }
  function spct(v, d) { return (v >= 0 ? '+' : '−') + pct(Math.abs(v), d); }
  function tone(v, html) { return '<span class="' + (v >= 0 ? 'pos' : 'neg') + '">' + html + '</span>'; }
  function dateStr(isoDay, short) { return new Date(isoDay + 'T00:00:00Z').toLocaleDateString(LOC, { day: 'numeric', month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }); }
  function monthStr(isoDay) { return new Date(isoDay + 'T00:00:00Z').toLocaleDateString(LOC, { month: 'long', year: 'numeric', timeZone: 'UTC' }); }   // long: the short form is numeric in some locales (sk "10/2025")
  function f2(x) { return (x < 0 ? '\u2212' : '') + nf(Math.abs(x), 2); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- calculations ----------
  function dayIso(data, i) { return new Date(Date.parse(data.start + 'T00:00:00Z') + i * DAY).toISOString().slice(0, 10); }
  function dayIdx(data, iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(data.start + 'T00:00:00Z')) / DAY); }
  function monthIso(first, k) { var m = +first.slice(5, 7) - 1 + k; return (+first.slice(0, 4) + Math.floor(m / 12)) + '-' + ('0' + (m % 12 + 1)).slice(-2) + '-01'; }
  function monthsFrom(first, iso) { return (+iso.slice(0, 4) - +first.slice(0, 4)) * 12 + (+iso.slice(5, 7) - +first.slice(5, 7)); }
  function pearson(a, b) {
    var n = a.length, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (var i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
    var va = saa - sa * sa / n, vb = sbb - sb * sb / n;
    return va > 0 && vb > 0 ? (sab - sa * sb / n) / Math.sqrt(va * vb) : null;
  }
  // US trading days that the Bitcoin series covers, with the return of both since the previous trading day
  // (so Bitcoin's weekend moves are part of its Monday return)
  function pairs(data, key) {
    var P = data.price, E = data.x.eq, out = [], pi = null, pe = null;
    for (var k = 0; k < E.days.length; k++) {
      var i = dayIdx(data, E.days[k]); if (i < 0 || i >= P.length || !(P[i] > 0) || !(E[key][k] > 0)) continue;
      if (pi !== null) out.push({ i: i, y: +E.days[k].slice(0, 4), rb: P[i] / P[pi] - 1, re: E[key][k] / pe - 1 });
      pi = i; pe = E[key][k];
    }
    return out;
  }
  // Pearson correlation of the last `win` trading-day returns, as a daily series (each value holds until the next trading day)
  function rollCorr(data, T, win) {
    var out = new Array(data.price.length), k, i;
    for (i = 0; i < out.length; i++) out[i] = null;
    for (k = win - 1; k < T.length; k++) {
      var w = T.slice(k - win + 1, k + 1), c = pearson(w.map(function (t) { return t.rb; }), w.map(function (t) { return t.re; }));
      var to = k + 1 < T.length ? T[k + 1].i : T[k].i + 1;
      for (i = T[k].i; i < to; i++) out[i] = c;
    }
    return out;
  }
  function sma(P, n) {
    var out = new Array(P.length), s = 0;
    for (var i = 0; i < P.length; i++) { s += P[i]; if (i >= n) s -= P[i - n]; out[i] = i >= n - 1 ? s / n : null; }
    return out;
  }
  // 50-week average for every day: the mean of that day's close and the closes 7, 14, ... 343 days earlier (50 weekly closes)
  function wma(P, weeks) {
    var out = new Array(P.length), span = (weeks - 1) * 7;
    for (var i = 0; i < P.length; i++) {
      out[i] = null; if (i < span) continue;
      var s = 0; for (var k = 0; k < weeks; k++) s += P[i - 7 * k]; out[i] = s / weeks;
    }
    return out;
  }
  // weekly closes (Sundays, UTC) on which the close moved to the other side of the 50-week average
  function weekCrosses(data, P, W) {
    var out = [], prev = null, above = 0, weeks = 0;
    for (var i = 0; i < P.length; i++) {
      if (W[i] == null || new Date(Date.parse(data.start + 'T00:00:00Z') + i * DAY).getUTCDay() !== 0) continue;
      var up = P[i] > W[i]; weeks++; if (up) above++;
      if (prev !== null && up !== prev) out.push({ i: i, up: up });
      prev = up;
    }
    return { x: out, share: weeks ? above / weeks : 0 };
  }
  // Wilder's RSI: the first average is a plain mean of n changes, then each day is smoothed with weight 1/n
  function rsi(P, n) {
    var out = new Array(P.length), g = 0, l = 0;
    for (var i = 0; i < P.length; i++) {
      out[i] = null; if (!i) continue;
      var ch = P[i] - P[i - 1], up = ch > 0 ? ch : 0, dn = ch < 0 ? -ch : 0;
      if (i <= n) { g += up / n; l += dn / n; } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; }
      if (i >= n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return out;
  }
  // index of the all-time high as of each day (a later equal close does not move it)
  function athIdx(P) { var out = new Array(P.length), k = 0; for (var i = 0; i < P.length; i++) { if (P[i] > P[k]) k = i; out[i] = k; } return out; }
  // days when the 50-day average crosses the 200-day average
  function crosses(P) {
    var a = sma(P, 50), b = sma(P, 200), out = [];
    for (var i = 200; i < P.length; i++) {
      var prev = a[i - 1] - b[i - 1], cur = a[i] - b[i];
      if (prev <= 0 && cur > 0) out.push({ i: i, up: true }); else if (prev >= 0 && cur < 0) out.push({ i: i, up: false });
    }
    return out;
  }
  // stretches between one all-time high and the next; `end` is null while the last one is still open
  function stretches(P) {
    var A = athIdx(P), out = [], last = P.length - 1;
    for (var i = 1; i <= last; i++) if (A[i] !== A[i - 1] && i - A[i - 1] > 1) out.push({ peak: A[i - 1], end: i, days: i - A[i - 1] });
    if (A[last] !== last) out.push({ peak: A[last], end: null, days: last - A[last] });
    return out;
  }
  // drawdown episodes: from an all-time high through a close at least BEAR below it, until the next all-time high
  function episodes(P) {
    var out = [], peak = 0, low = 0;
    for (var i = 1; i < P.length; i++) {
      if (P[i] > P[peak]) { if (1 - P[low] / P[peak] >= BEAR) out.push({ peak: peak, low: low, end: i }); peak = i; low = i; }
      else if (P[i] < P[low]) low = i;
    }
    if (1 - P[low] / P[peak] >= BEAR) out.push({ peak: peak, low: low, end: null });
    return out;
  }
  // close-to-close return of each calendar quarter; the first quarter of the data has no earlier close and is left out
  function quarters(data) {
    var P = data.price, out = [], prevClose = null, curKey = null, y, q;
    for (var i = 0; i < P.length; i++) {
      var d = dayIso(data, i), key = d.slice(0, 4) + 'Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1);
      if (key !== curKey) {
        if (curKey !== null) { if (prevClose !== null) out.push({ y: y, q: q, r: P[i - 1] / prevClose - 1, open: false }); prevClose = P[i - 1]; }
        curKey = key; y = +d.slice(0, 4); q = +key.slice(5);
      }
    }
    if (prevClose !== null) out.push({ y: y, q: q, r: P[P.length - 1] / prevClose - 1, open: true });
    return out;
  }
  // rolling Sharpe ratio of daily returns over `win` days, annualised with sqrt(365); risk-free rate 0
  function sharpe(P, win) {
    var n = P.length, out = new Array(n), s1 = [0], s2 = [0];
    for (var i = 1; i < n; i++) { var r = P[i] / P[i - 1] - 1; s1[i] = s1[i - 1] + r; s2[i] = s2[i - 1] + r * r; }
    for (var j = 0; j < n; j++) {
      out[j] = null; if (j < win) continue;
      var m = (s1[j] - s1[j - win]) / win, v = ((s2[j] - s2[j - win]) - win * m * m) / (win - 1);
      if (v > 0) out[j] = m / Math.sqrt(v) * Math.sqrt(365);
    }
    return out;
  }
  function vol(P, win) { var n = P.length - 1, s = 0, s2 = 0; for (var i = n - win + 1; i <= n; i++) { var r = P[i] / P[i - 1] - 1; s += r; s2 += r * r; } var m = s / win; return Math.sqrt((s2 - win * m * m) / (win - 1)) * Math.sqrt(365); }
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function share(arr, test) { var n = 0, t = 0; arr.forEach(function (v) { if (v == null) return; t++; if (test(v)) n++; }); return t ? n / t : 0; }

  // ---------- tiles, tables and chart definitions per page ----------
  // each returns {tiles: [[valueHtml, subText], x4], rows: tbody html or '', def: chart definition (browser only)}
  var VIEW = {
    ma: function (data) {
      var P = data.price, n = P.length - 1, a = sma(P, 50), b = sma(P, 200), X = crosses(P), last = X[X.length - 1];
      var vs = function (m) { return I.c_price_vs.replace('{p}', spct(P[n] / m - 1)); };
      return {
        tiles: [[money(P[n]), 'USD'], [money(a[n]), vs(a[n])], [money(b[n]), vs(b[n])], [esc(last.up ? I.c_golden : I.c_death), dateStr(dayIso(data, last.i))]],
        rows: X.slice().reverse().map(function (x) { return '<tr><td>' + dateStr(dayIso(data, x.i)) + '</td><td>' + esc(x.up ? I.c_golden : I.c_death) + '</td><td>' + money(P[x.i]) + '</td></tr>'; }).join(''),
        def: { log: true, time: true, lines: [{ label: I.c_s_200, color: COL.purple, vals: b, fmt: money }, { label: I.c_s_50, color: COL.blue, vals: a, fmt: money }, { label: I.c_s_price, color: COL.price, vals: P, fmt: money }],
          marks: X.map(function (x) { return { i: x.i, y: a[x.i], color: x.up ? COL.green : COL.red }; }) }
      };
    },
    ma50w: function (data) {
      var P = data.price, n = P.length - 1, W = wma(P, 50), C = weekCrosses(data, P, W), X = C.x, last = X[X.length - 1];
      var side = P[n] > W[n], since = last && last.up === side ? dateStr(dayIso(data, last.i)) : '';
      return {
        tiles: [[money(P[n]), 'USD'], [money(W[n]), I.c_price_vs.replace('{p}', spct(P[n] / W[n] - 1))],
          [esc(side ? I.c_above : I.c_below), since ? I.c_since_d.replace('{d}', since) : ''], [pct(C.share, 0), esc(I.c_share_sub)]],
        rows: X.slice().reverse().map(function (x) {
          return '<tr><td>' + dateStr(dayIso(data, x.i)) + '</td><td>' + esc(x.up ? I.c_up : I.c_down) + '</td><td>' + money(P[x.i]) + '</td><td>' + money(W[x.i]) + '</td></tr>';
        }).join(''),
        def: { log: true, time: true, lines: [{ label: I.c_s_50w, color: COL.indigo, vals: W, fmt: money }, { label: I.c_s_price, color: COL.price, vals: P, fmt: money }],
          marks: X.map(function (x) { return { i: x.i, y: W[x.i], color: x.up ? COL.green : COL.red }; }),
          extra: function (i) { return W[i] ? [[I.c_s_gap, spct(P[i] / W[i] - 1)]] : []; } }
      };
    },
    rsi: function (data) {
      var P = data.price, n = P.length - 1, R = rsi(P, 14), v = R[n];
      return {
        tiles: [[nf(v, 1), esc(v > 70 ? I.c_z_hi : v < 30 ? I.c_z_lo : I.c_z_mid)], [pct(share(R, function (x) { return x > 70; }), 0), esc(I.c_since)],
          [pct(share(R, function (x) { return x < 30; }), 0), esc(I.c_since)], [money(P[n]), 'USD']],
        rows: '',
        def: { time: true, yMin: 0, yMax: 100, ticks: [0, 30, 50, 70, 100], bands: [[70, 100], [0, 30]], lines: [{ label: I.c_s_rsi, color: COL.pink, vals: R, fmt: function (x) { return nf(x, 1); } }],
          extra: function (i) { return [[I.c_s_price, money(P[i])]]; } }
      };
    },
    dsa: function (data) {
      var P = data.price, n = P.length - 1, A = athIdx(P), D = A.map(function (k, i) { return i - k; }), S = stretches(P);
      var top = S.slice().sort(function (x, y) { return y.days - x.days; }), lg = top[0];
      return {
        tiles: [[nf(D[n]), esc(I.c_days)], [money(P[A[n]]), dateStr(dayIso(data, A[n]))], [tone(P[n] / P[A[n]] - 1, spct(P[n] / P[A[n]] - 1)), money(P[n])],
          [nf(lg.days), monthStr(dayIso(data, lg.peak)) + ' – ' + (lg.end == null ? I.c_ongoing : monthStr(dayIso(data, lg.end)))]],
        rows: top.slice(0, 8).map(function (s) {
          return '<tr' + (s.end == null ? ' class="bc-now"' : '') + '><td>' + dateStr(dayIso(data, s.peak)) + '</td><td>' + (s.end == null ? esc(I.c_ongoing) : dateStr(dayIso(data, s.end))) + '</td><td>' + nf(s.days) + '</td><td>' + money(P[s.peak]) + '</td></tr>';
        }).join(''),
        def: { time: true, yMin: 0, lines: [{ label: I.c_s_days, color: COL.pink, vals: D, fmt: function (x) { return nf(x); } }],
          extra: function (i) { return [[I.c_s_price, money(P[i])], [I.c_s_vs_ath, spct(P[i] / P[A[i]] - 1)]]; } }
      };
    },
    bear: function (data) {
      var P = data.price, n = P.length - 1, A = athIdx(P), E = episodes(P), dd = P[n] / P[A[n]] - 1;
      var deep = E.slice().sort(function (x, y) { return P[x.low] / P[x.peak] - P[y.low] / P[y.peak]; })[0];
      var done = E.filter(function (e) { return e.end != null; });
      return {
        tiles: [[tone(dd, spct(dd)), I.c_from_high.replace('{d}', dateStr(dayIso(data, A[n])))], [nf(n - A[n]), esc(I.c_days)],
          [tone(-1, spct(P[deep.low] / P[deep.peak] - 1)), I.c_peak_of.replace('{d}', monthStr(dayIso(data, deep.peak)))],
          [nf(median(done.map(function (e) { return e.low - e.peak; }))), I.c_median_n.replace('{n}', nf(done.length))]],
        rows: E.slice().reverse().map(function (e) {
          return '<tr' + (e.end == null ? ' class="bc-now"' : '') + '><td>' + dateStr(dayIso(data, e.peak)) + '</td><td>' + money(P[e.peak]) + '</td><td>' + dateStr(dayIso(data, e.low)) + '</td><td>' + spct(P[e.low] / P[e.peak] - 1) +
            '</td><td>' + nf(e.low - e.peak) + '</td><td>' + (e.end == null ? esc(I.c_ongoing) : nf(e.end - e.peak)) + '</td></tr>';
        }).join(''),
        def: { yMax: 0, yMin: -1, ticks: [0, -0.2, -0.4, -0.6, -0.8, -1], xLabel: I.c_x_days,
          lines: E.map(function (e, k) {
            var to = e.end == null ? n : e.end, vals = []; for (var i = e.peak; i <= to; i++) vals.push(P[i] / P[e.peak] - 1);
            return { label: monthStr(dayIso(data, e.peak)), color: e.end == null ? COL.price : EP_COL[k % EP_COL.length], vals: vals, fmt: function (x) { return spct(x); }, bold: e.end == null };
          }) }
      };
    },
    qr: function (data) {
      var Q = quarters(data), closed = Q.filter(function (x) { return !x.open; }), cur = Q[Q.length - 1];
      var best = closed.slice().sort(function (a, b) { return b.r - a.r; })[0], worst = closed.slice().sort(function (a, b) { return a.r - b.r; })[0];
      var pos = closed.filter(function (x) { return x.r > 0; }).length, name = function (x) { return (I.c_qp || 'Q') + x.q + ' ' + x.y; };   // c_qp: quarter prefix where it is not Q (fr, es: T)
      var by = {}, years = []; Q.forEach(function (x) { if (!by[x.y]) { by[x.y] = {}; years.push(x.y); } by[x.y][x.q] = x; });
      var cell = function (x) {
        if (!x) return '<td class="bc-nil">–</td>';
        var a = Math.min(0.55, 0.1 + Math.abs(x.r) * 0.45);
        return '<td style="background:rgba(' + (x.r >= 0 ? '63,185,80' : '248,81,73') + ',' + a.toFixed(2) + ')"' + (x.open ? ' class="bc-open"' : '') + '>' + spct(x.r) + (x.open ? '*' : '') + '</td>';
      };
      var rows = years.slice().reverse().map(function (y) { return '<tr><th scope="row">' + y + '</th>' + [1, 2, 3, 4].map(function (q) { return cell(by[y][q]); }).join('') + '</tr>'; }).join('');
      var agg = function (label, fn) {
        return '<tr class="bc-agg"><th scope="row">' + esc(label) + '</th>' + [1, 2, 3, 4].map(function (q) { var v = closed.filter(function (x) { return x.q === q; }).map(function (x) { return x.r; }); return '<td>' + (v.length ? spct(fn(v)) : '–') + '</td>'; }).join('') + '</tr>';
      };
      rows += agg(I.c_avg, function (v) { return v.reduce(function (a, b) { return a + b; }, 0) / v.length; }) + agg(I.c_median, median);
      return {
        tiles: [[tone(cur.r, spct(cur.r)), name(cur)], [pct(pos / closed.length, 0), I.c_x_of_y.replace('{x}', nf(pos)).replace('{y}', nf(closed.length))],
          [tone(best.r, spct(best.r, 0)), name(best)], [tone(worst.r, spct(worst.r, 0)), name(worst)]],
        rows: rows, def: null
      };
    },
    sharpe: function (data) {
      var P = data.price, n = P.length - 1, a = sharpe(P, 365), b = sharpe(P, 1460), ret = P[n] / P[n - 365] - 1;
      return {
        tiles: [[f2(a[n]), esc(I.c_w_1y)], [f2(b[n]), esc(I.c_w_4y)], [tone(ret, spct(ret)), esc(I.c_w_1y)], [pct(vol(P, 365), 0), esc(I.c_annualised)]],
        rows: '',
        def: { time: true, zero: true, lines: [{ label: I.c_s_4y, color: COL.purple, vals: b, fmt: f2 }, { label: I.c_s_1y, color: COL.teal, vals: a, fmt: f2 }],
          extra: function (i) { return [[I.c_s_price, money(P[i])]]; } }
      };
    },
    m2: function (data) {
      var P = data.price, n = P.length - 1, M = data.x.m2, V = M.vals, L = V.length - 1, i;
      // each day takes its month's figure; days after the latest published month stay empty
      var D = new Array(P.length);
      for (i = 0; i <= n; i++) { var k = monthsFrom(M.first, dayIso(data, i)); D[i] = k >= 0 && k <= L ? V[k] / 1000 : null; }
      // Bitcoin's close on the last day of month k
      var endOf = function (k) { var j = dayIdx(data, monthIso(M.first, k + 1)) - 1; return j >= 0 && j <= n ? P[j] : null; };
      var mName = function (k) { return monthStr(monthIso(M.first, k)); }, k0 = Math.max(0, monthsFrom(M.first, data.start));
      var m12 = V[L] / V[L - 12] - 1, b12 = endOf(L) / endOf(L - 12) - 1, to = I.c_12m_to.replace('{m}', mName(L));
      var rows = '', y0 = +data.start.slice(0, 4) + 1, yL = +monthIso(M.first, L).slice(0, 4);
      for (var y = yL; y >= y0; y--) {
        var kd = Math.min(L, monthsFrom(M.first, y + '-12-01')), kp = monthsFrom(M.first, (y - 1) + '-12-01'), open = kd < monthsFrom(M.first, y + '-12-01');
        if (kp < 0 || kd <= kp || endOf(kd) == null || endOf(kp) == null) continue;
        var rm = V[kd] / V[kp] - 1, rb = endOf(kd) / endOf(kp) - 1;
        rows += '<tr' + (open ? ' class="bc-now"' : '') + '><td>' + y + (open ? '*' : '') + '</td><td>' + nf(V[kd] / 1000, 2) + '</td><td>' + tone(rm, spct(rm)) + '</td><td>' + tone(rb, spct(rb, 0)) + '</td></tr>';
      }
      return {
        tiles: [[nf(V[L] / 1000, 2), esc(I.c_tril) + ', ' + mName(L)], [tone(m12, spct(m12)), esc(to)], [tone(b12, spct(b12)), esc(to)],
          [tone(V[L] / V[k0] - 1, spct(V[L] / V[k0] - 1, 0)), mName(k0) + ' – ' + mName(L)]],
        rows: rows,
        def: { log: true, time: true, lines: [{ label: I.c_s_m2, color: COL.blue, vals: D, fmt: function (x) { return nf(x, 2); }, right: true }, { label: I.c_s_price, color: COL.price, vals: P, fmt: money }] }
      };
    },
    corr: function (data) {
      var P = data.price, WIN = 90, Ts = pairs(data, 'spx'), Tn = pairs(data, 'ndx'), a = rollCorr(data, Ts, WIN), b = rollCorr(data, Tn, WIN);
      var n = Ts[Ts.length - 1].i, sum = 0, cnt = 0, hi = null;
      a.forEach(function (v, i) { if (v == null) return; sum += v; cnt++; if (hi === null || v > a[hi]) hi = i; });
      var byYear = function (T) { var o = {}; T.forEach(function (t) { (o[t.y] = o[t.y] || []).push(t); }); return o; }, ys = byYear(Ts), yn = byYear(Tn), lastY = Ts[Ts.length - 1].y;
      var yc = function (w) { return w && w.length >= 30 ? f2(pearson(w.map(function (t) { return t.rb; }), w.map(function (t) { return t.re; }))) : '–'; };
      var rows = Object.keys(ys).sort().reverse().map(function (y) {
        var open = +y === lastY && dayIso(data, n).slice(5) !== '12-31';
        return '<tr' + (open ? ' class="bc-now"' : '') + '><td>' + y + (open ? '*' : '') + '</td><td>' + yc(ys[y]) + '</td><td>' + yc(yn[y]) + '</td><td>' + nf(ys[y].length) + '</td></tr>';
      }).join('');
      return {
        asOf: dayIso(data, n),
        tiles: [[f2(a[n]), esc(I.c_w_90)], [f2(b[n]), esc(I.c_w_90)], [f2(sum / cnt), esc(I.c_all_days)], [f2(a[hi]), dateStr(dayIso(data, hi))]],
        rows: rows,
        def: { time: true, zero: true, last: n, lines: [{ label: I.c_s_btc, color: COL.price, vals: P, fmt: money, right: true, rlog: true }, { label: I.c_s_ndx, color: COL.purple, vals: b, fmt: f2 }, { label: I.c_s_spx, color: COL.teal, vals: a, fmt: f2 }] }
      };
    },
    mvrv: function (data) {
      var P = data.price, R = data.realized, M = data.x.mcap, o = dayIdx(data, data.x.start), n = Math.min(P.length, M.length + o) - 1, SKIP = 365;
      // Z = (market cap - realized cap) / standard deviation of every daily market cap up to that day;
      // realized cap = market cap * realized price / price. The first SKIP days have too short a history for a stable deviation.
      var Z = new Array(n + 1), s = 0, s2 = 0, c = 0, i;
      for (i = 0; i <= n; i++) {
        var m = M[i - o]; Z[i] = null; if (!(m > 0)) continue;
        s += m; s2 += m * m; c++;
        var sd = Math.sqrt(Math.max(0, s2 / c - (s / c) * (s / c)));
        if (c > SKIP && sd > 0 && P[i] > 0 && R[i] > 0) Z[i] = (m - m * R[i] / P[i]) / sd;
      }
      var by = {}, years = [];
      for (i = 0; i <= n; i++) { if (Z[i] == null) continue; var y = dayIso(data, i).slice(0, 4), b = by[y]; if (!b) { b = by[y] = { lo: i, hi: i }; years.push(y); } if (Z[i] < Z[b.lo]) b.lo = i; if (Z[i] > Z[b.hi]) b.hi = i; b.end = i; }
      var lastY = dayIso(data, n).slice(0, 4), open = dayIso(data, n).slice(5) !== '12-31';
      var rows = years.slice().reverse().map(function (y) {
        var b = by[y], now = y === lastY && open;
        return '<tr' + (now ? ' class="bc-now"' : '') + '><td>' + y + (now ? '*' : '') + '</td><td>' + f2(Z[b.lo]) + '</td><td>' + f2(Z[b.hi]) + '</td><td>' + f2(Z[b.end]) + '</td></tr>';
      }).join('');
      var mc = M[n - o];
      return {
        asOf: dayIso(data, n),
        tiles: [[f2(Z[n]), esc(I.c_std)], [f2(P[n] / R[n]), esc(I.c_ratio_sub)], [nf(mc / 1e6, 2), esc(I.c_tril)], [nf(mc * R[n] / P[n] / 1e6, 2), esc(I.c_tril)]],
        rows: rows,
        def: { time: true, zero: true, last: n, lines: [{ label: I.c_s_z, color: COL.indigo, vals: Z, fmt: f2 }],
          extra: function (i) { return [[I.c_s_price, money(P[i])], [I.c_s_ratio, f2(P[i] / R[i])]]; } }
      };
    },
    etf: function (data) {
      var P = data.price, X = data.x, F = X.funds, V = new Array(P.length), D = 0, B = 0, first = null, last = null, i;
      var per = F.map(function (f) { return { t: f.t, name: f.name, d: 0, b: 0 }; });
      for (i = 0; i < V.length; i++) V[i] = null;
      // average price = dollars traded / bitcoin equivalent traded (each day's dollar volume divided by that day's close)
      X.days.forEach(function (day, k) {
        var j = dayIdx(data, day); if (j < 0 || j >= P.length || !(P[j] > 0)) return;
        if (last !== null) for (i = last + 1; i < j; i++) V[i] = V[last];   // weekends and holidays keep the last value
        F.forEach(function (f, m) { var u = f.usd[k]; if (!(u > 0)) return; per[m].d += u; per[m].b += u / P[j]; D += u; B += u / P[j]; });
        if (B > 0) { V[j] = D / B; if (first === null) first = j; last = j; }
      });
      var v = V[last], gap = P[last] / v - 1;
      var rows = per.filter(function (f) { return f.b > 0; }).sort(function (a, b) { return b.d - a.d; }).map(function (f) {
        var a = f.d / f.b, g = P[last] / a - 1;
        return '<tr><td>' + esc(f.t) + '</td><td>' + esc(f.name) + '</td><td>' + money(a) + '</td><td>' + pct(f.d / D) + '</td><td>' + tone(g, spct(g)) + '</td></tr>';
      }).join('');
      return {
        asOf: dayIso(data, last),
        tiles: [[money(v), esc(I.c_since.replace('{d}', dateStr(dayIso(data, first))))], [tone(gap, spct(gap)), esc(I.c_since.replace('{d}', dateStr(dayIso(data, first))))], [money(P[last]), 'USD'], [nf(D / 1000, 1), esc(I.c_bil)]],
        rows: rows,
        def: { time: true, first: first, last: last, lines: [{ label: I.c_s_vwap, color: COL.teal, vals: V, fmt: money }, { label: I.c_s_price, color: COL.price, vals: P, fmt: money }] }
      };
    }
  };
  function parts(data, cfg, strings) { CFG = cfg; I = strings; LOC = cfg.locale; return VIEW[cfg.chart](data); }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { parts: parts }; return; }
  if (typeof document === 'undefined') return;

  // ---------- browser ----------
  try { I = JSON.parse(document.getElementById('bc-i18n').textContent); CFG = JSON.parse(document.getElementById('bc-cfg').textContent); } catch (e) { return; }
  LOC = CFG.locale;
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var data = null, view = null, on0 = q('#bcRange .seg-btn.on'), range = on0 ? +on0.getAttribute('data-r') : 0;   // the default range is the button marked .on in the HTML

  function fmtAxis(y, def) {
    if (def.log) return y < 1 ? new Intl.NumberFormat(LOC, { maximumSignificantDigits: 1 }).format(y) : nf(y, 0);   // full numbers: no "10 tis." style abbreviations
    if (CFG.chart === 'bear') return pct(y, 0);
    return Math.abs(y) < 10 && y % 1 ? nf(y, 1) : nf(y, 0);
  }
  function logTicks(lo, hi) {
    var t = [], e = Math.floor(Math.log10(lo));
    for (; e <= Math.ceil(Math.log10(hi)); e++) [1, 2, 5].forEach(function (m) { var x = m * Math.pow(10, e); if (x >= lo && x <= hi) t.push(x); });
    while (t.length > 8) t = t.filter(function (x, i) { return i % 2 === 0; });
    return t;
  }
  function linTicks(lo, hi) {
    var raw = (hi - lo) / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p, step = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, t = [];
    for (var y = Math.ceil(lo / step) * step; y <= hi + step * 1e-6; y += step) t.push(Math.abs(y) < step * 1e-6 ? 0 : y);
    return t;
  }

  // def line {right: true} has its own axis on the right; with rlog it turns logarithmic when the visible range spans more than 10x
  function draw() {
    var def = view.def, svg = q('#bcChart'), tip = q('#bcTip'); if (!def || !svg) return;
    var N = def.last != null ? def.last + 1 : Math.max.apply(null, def.lines.map(function (l) { return l.vals.length; })), base = def.first || 0, from = base;
    if (def.time && range) { var f = new Date(dayIso(data, N - 1) + 'T00:00:00Z'); f.setUTCFullYear(f.getUTCFullYear() - range); from = Math.max(base, Math.round((f - Date.parse(data.start + 'T00:00:00Z')) / DAY)); }
    var W = svg.clientWidth || 600, H = svg.clientHeight || 320, Pd = { l: 58, r: 14, t: 12, b: def.xLabel ? 44 : 28 };
    var span = Math.max(1, N - 1 - from), step = Math.max(1, Math.floor(span / Math.min(1400, (W - Pd.l - Pd.r) * 2))), idx = [];
    for (var i = from; i < N; i += step) idx.push(i);
    if (idx[idx.length - 1] !== N - 1) idx.push(N - 1);
    var lo = Infinity, hi = -Infinity, rlo = Infinity, rhi = -Infinity, rlog = false;
    def.lines.forEach(function (l) { idx.forEach(function (k) {
      var y = l.vals[k]; if (y == null) return;
      if (l.right) { rlo = Math.min(rlo, y); rhi = Math.max(rhi, y); if (l.rlog) rlog = true; return; }   // right axis: its own scale
      if (def.log && !(y > 0)) return; lo = Math.min(lo, y); hi = Math.max(hi, y);
    }); });
    if (def.yMin != null) lo = def.yMin; if (def.yMax != null) hi = def.yMax;
    if (def.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    var T = function (y) { return def.log ? Math.log10(y) : y; }, pad = def.yMin != null && def.yMax != null ? 0 : (T(hi) - T(lo)) * 0.04 || 1;
    var y0 = T(lo) - (def.yMin != null ? 0 : pad), y1 = T(hi) + (def.yMax != null ? 0 : pad);
    var ticks = def.ticks || (def.log ? logTicks(Math.pow(10, y0), Math.pow(10, y1)) : linTicks(y0, y1));
    // left margin fits the longest y label (11 px mono, ~6.7 px a character)
    Pd.l = Math.max(40, Math.ceil(12 + 6.7 * Math.max.apply(null, ticks.map(function (y) { return fmtAxis(y, def).length; }))));
    rlog = rlog && rlo > 0 && rhi / rlo > 10;
    var rticks = [], r0 = 0, r1 = 1, rdec = 0, RT = function (y) { return rlog ? Math.log10(y) : y; };
    var rfmt = function (y) { return rlog ? fmtAxis(y, { log: true }) : nf(y, rdec); };
    if (rhi > -Infinity) {
      var rpad = (RT(rhi) - RT(rlo)) * 0.04 || 1; r0 = RT(rlo) - rpad; r1 = RT(rhi) + rpad; rticks = rlog ? logTicks(Math.pow(10, r0), Math.pow(10, r1)) : linTicks(r0, r1);
      rdec = rticks.length > 1 && rticks[1] - rticks[0] < 1 ? 1 : 0;
      Pd.r = Math.ceil(14 + 6.7 * Math.max.apply(null, rticks.map(function (y) { return rfmt(y).length; })));
    }
    var X = function (k) { return Pd.l + (W - Pd.l - Pd.r) * (k - from) / span; };
    var Y = function (y) { return Pd.t + (H - Pd.t - Pd.b) * (1 - (T(y) - y0) / (y1 - y0)); };
    var YR = function (y) { return Pd.t + (H - Pd.t - Pd.b) * (1 - (RT(y) - r0) / (r1 - r0)); };
    var ok = function (l, y) { return y != null && (l.right || !def.log || y > 0); };
    var h = '';
    (def.bands || []).forEach(function (b) { h += '<rect class="zone" x="' + Pd.l + '" y="' + Y(b[1]).toFixed(1) + '" width="' + (W - Pd.l - Pd.r) + '" height="' + (Y(b[0]) - Y(b[1])).toFixed(1) + '"/>'; });
    ticks.forEach(function (y) {
      h += '<line class="grid' + (def.zero && y === 0 ? ' zero' : '') + '" x1="' + Pd.l + '" x2="' + (W - Pd.r) + '" y1="' + Y(y).toFixed(1) + '" y2="' + Y(y).toFixed(1) + '"/><text class="ax" x="' + (Pd.l - 8) + '" y="' + (Y(y) + 4).toFixed(1) + '" text-anchor="end">' + fmtAxis(y, def) + '</text>';
    });
    rticks.forEach(function (y) { h += '<text class="ax" x="' + (W - Pd.r + 8) + '" y="' + (YR(y) + 4).toFixed(1) + '">' + rfmt(y) + '</text>'; });
    // x labels ~56 px apart: years (or months for the 1-year view) on time charts, day counts otherwise
    var lab = [], maxL = Math.max(2, Math.floor((W - Pd.l - Pd.r) / 56));
    if (def.time) {
      var seen = {}, byYear = span > 500;
      for (var k = from; k < N; k++) {
        var d = dayIso(data, k), key = byYear ? d.slice(0, 4) : d.slice(0, 7);
        if (!seen[key] && (byYear ? d.slice(5) === '01-01' : d.slice(8) === '01')) { seen[key] = 1; lab.push([k, byYear ? key : new Date(d + 'T00:00:00Z').toLocaleDateString(LOC, { month: 'short', timeZone: 'UTC' })]); }
      }
    } else { linTicks(0, N - 1).forEach(function (x) { if (x <= N - 1) lab.push([x, nf(x)]); }); }
    var ls = 1; while (lab.length / ls > maxL) ls++;
    lab.forEach(function (l, j) { if (j % ls === 0) h += '<text class="ax" x="' + X(l[0]).toFixed(1) + '" y="' + (H - Pd.b + 20) + '" text-anchor="middle">' + l[1] + '</text>'; });
    if (def.xLabel) h += '<text class="ax" x="' + ((Pd.l + W - Pd.r) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(def.xLabel) + '</text>';
    def.lines.forEach(function (l) {
      var d = '', pen = false;
      idx.forEach(function (k) { var y = l.vals[k]; if (!ok(l, y)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(k).toFixed(1) + ' ' + (l.right ? YR : Y)(y).toFixed(1); pen = true; });
      h += '<path class="ln' + (l.bold ? ' bold' : '') + '" stroke="' + l.color + '" d="' + d + '"/>';
    });
    (def.marks || []).forEach(function (m) { if (m.i >= from) h += '<circle class="mk" r="4" cx="' + X(m.i).toFixed(1) + '" cy="' + Y(m.y).toFixed(1) + '" fill="' + m.color + '"/>'; });
    h += '<g class="hover" style="display:none"><line class="xh" y1="' + Pd.t + '" y2="' + (H - Pd.b) + '"/>' + def.lines.map(function (l) { return '<circle class="dot" r="4" fill="' + l.color + '"/>'; }).join('') + '</g>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = h;
    var hover = q('.hover', svg), line = q('.xh', svg), dots = qa('.dot', svg);
    function move(ev) {
      var rc = svg.getBoundingClientRect(), x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rc.left;
      var i = Math.round(from + (x - Pd.l) / (W - Pd.l - Pd.r) * span); i = Math.max(from, Math.min(N - 1, i));
      hover.style.display = ''; line.setAttribute('x1', X(i)); line.setAttribute('x2', X(i));
      var rowsH = '';
      def.lines.slice().reverse().forEach(function (l) {
        var y = l.vals[i], dot = dots[def.lines.indexOf(l)];
        if (!ok(l, y)) { dot.style.display = 'none'; return; }
        dot.style.display = ''; dot.setAttribute('cx', X(i)); dot.setAttribute('cy', (l.right ? YR : Y)(y));
        rowsH += '<div><span><i style="background:' + l.color + '"></i>' + esc(l.label) + '</span><span>' + l.fmt(y) + '</span></div>';
      });
      (def.extra ? def.extra(i) : []).forEach(function (r) { rowsH += '<div><span>' + esc(r[0]) + '</span><span>' + r[1] + '</span></div>'; });
      tip.innerHTML = '<b>' + (def.time ? dateStr(dayIso(data, i)) : esc(I.c_tip_day.replace('{n}', nf(i)))) + '</b>' + rowsH;
      tip.style.display = 'block';
      var left = X(i) + 14; if (left + tip.offsetWidth > W) left = X(i) - tip.offsetWidth - 14;
      tip.style.left = Math.max(0, left + 10) + 'px'; tip.style.top = '16px';
    }
    function out() { hover.style.display = 'none'; tip.style.display = 'none'; }
    svg.onmousemove = move; svg.onmouseleave = out; svg.ontouchstart = move; svg.ontouchmove = move; svg.ontouchend = out;
    var key = q('#bcKey'); if (key && def.lines.length > 1) key.innerHTML = def.lines.slice().reverse().map(function (l) { return '<span><i style="--c:' + l.color + '"></i>' + esc(l.label) + '</span>'; }).join('');
  }

  // US market series (weekends, holidays, late runs): 5 days before the note; the daily Bitcoin series keep the default 3
  function fresh(asOf) { if (window.VBFresh) VBFresh.show(q('#bcAsOf').parentNode, asOf, { days: { etf: 5, corr: 5 }[CFG.chart] }); }

  function render() {
    view = VIEW[CFG.chart](data);
    view.tiles.forEach(function (t, k) { var e = q('[data-k="t' + (k + 1) + '"]'); if (!e) return; q('.bd-v', e).innerHTML = t[0]; q('.bd-s', e).innerHTML = t[1]; });
    var rows = q('#bcRows'); if (rows && view.rows) rows.innerHTML = view.rows;
    draw();
    var asOf = view.asOf || data.asOf;
    q('#bcAsOf').textContent = I.c_asof.replace('{d}', dateStr(asOf));
    fresh(asOf);
  }
  qa('#bcRange .seg-btn').forEach(function (b) { b.addEventListener('click', function () {
    range = +b.getAttribute('data-r'); qa('#bcRange .seg-btn').forEach(function (x) { x.classList.toggle('on', x === b); }); if (data) draw();
  }); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (data) draw(); }, 150); });

  function fail() { q('#bcAsOf').textContent = I.c_unavailable; fresh(CFG.asOf || null); }
  function getJSON(src, i, test, done) {
    if (i >= src.length) { fail(); return; }
    fetch(src[i], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { if (!test(d)) throw new Error('bad'); return d; })
      .then(done, function () { getJSON(src, i + 1, test, done); });
  }
  getJSON([CFG.raw, CFG.local], 0, function (d) { return d && d.price && d.price.length >= 2000 && d.start; }, function (d) {
    if (!CFG.raw2) { data = d; render(); return; }
    getJSON([CFG.raw2, CFG.local2], 0, function (x) { return x && ((x.m2 && x.m2.vals && x.eq && x.eq.days && x.eq.days.length > 1000) || (x.mcap && x.mcap.length > 2000 && x.start) || (x.funds && x.days && x.days.length > 200)); }, function (x) { d.x = x; data = d; render(); });
  });
})();
