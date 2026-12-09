/* Virtuse Bitcoin Data (bitcoin-data.html, design v2): live values with loading, stale and error states.
   Sources: mempool.space (price, blocks, fees, hashrate, difficulty), CoinGecko (24 h change, market cap,
   price history); no other exchange APIs, data/asset-returns.json (year-to-date comparison), data/bitcoin-vs-commodities.json (Bitcoin vs gold teaser).
   Strings come from #bdI18n (written by i18n-tools/bitcoin-data/build_bitcoin_data.py). */
(function () {
  'use strict';
  var I = {};
  try { I = JSON.parse(document.getElementById('bdI18n').textContent); } catch (e) { return; }
  var MP = 'https://mempool.space/api', CG = 'https://api.coingecko.com/api/v3';
  var cgNext = 0; // CoinGecko's free API is rate-limited: at most one call every 5 minutes
  var LOC = I.locale || 'en-GB', STALE = 5 * 60 * 1000, HALVING = 210000;
  var cur = I.cur || 'USD';
  try { var saved = localStorage.getItem('vb-bd-cur'); if (saved === 'USD' || saved === 'EUR') cur = saved; } catch (e) {}
  var st = { price: null, chg: null, mcap: null, height: null, days: 90, hist: {}, histErr: {} };
  var groups = { price: { ok: 0, fail: false }, net: { ok: 0, fail: false }, supply: { ok: 0, fail: false }, macro: { ok: 0, fail: false }, gold: { ok: 0, fail: false } };
  // names a data file's "source" field may contain; the page shows the ones it does contain, never one it does not
  var PROVIDERS = ['Yahoo Finance', 'CoinGecko', 'CoinMetrics', 'FRED', 'mempool.space'];

  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function nf(n, d, dmin) { return Number(n).toLocaleString(LOC, { maximumFractionDigits: d || 0, minimumFractionDigits: dmin == null ? (d || 0) : dmin }); }
  function money(n, c, d) { return new Intl.NumberFormat(LOC, { style: 'currency', currency: c, maximumFractionDigits: d || 0, minimumFractionDigits: d || 0, currencyDisplay: 'narrowSymbol' }).format(n); }
  // a number word in the right form: forms = [after a decimal, 1, 2 to 4, 5 and more] (Slovak "901,5 miliardy", "2 miliardy", "5 miliárd")
  function word(forms, r) { return r % 1 ? forms[0] : r === 1 ? forms[1] : r >= 2 && r <= 4 ? forms[2] : forms[3]; }
  // large amounts: written out where the language needs it (I.big, Slovak), else the compact notation
  function moneyBig(n, c) {
    var B = I.big;
    if (B) {
      var tn = n >= 1e12, r = Math.round(n / (tn ? 1e12 : 1e9) * 10) / 10;
      return nf(r, 1, 0) + '<small>\u00a0' + word(B[tn ? 'tn' : 'bn'], r) + '\u00a0' + (c === 'EUR' ? '€' : c) + '</small>';
    }
    // the unit after the number ("Mrd. €", "млрд €") in small type, so the value stays on one line in a narrow card
    // and the key row keeps the height it had before the data came (layout shift)
    var parts = new Intl.NumberFormat(LOC, { style: 'currency', currency: c, notation: 'compact', maximumFractionDigits: 2, currencyDisplay: 'narrowSymbol' }).formatToParts(n);
    var head = '', tail = '', seen = false;
    parts.forEach(function (x) {
      var num = /^(integer|group|decimal|fraction|minusSign)$/.test(x.type);
      if (num) seen = true;
      if (!seen || num && !tail) head += x.value; else tail += x.value;
    });
    return tail.replace(/\s/g, '').length > 1 ? esc(head) + '<small>' + esc(tail.replace(/^\s+/, '\u00a0')) + '</small>' : esc(head + tail);
  }
  function pct(n, d, sign) { return (sign && n > 0 ? '+' : '') + nf(n, d) + I.pct; }
  // set() writes HTML, so text that comes from an outside API goes through esc() first.
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function set(key, html) { qa('[data-k="' + key + '"]').forEach(function (el) { var v = el.classList.contains('bd-m') ? q('.bd-v', el) : el; v.innerHTML = html; el.classList.remove('err'); }); }
  function j(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function ok(g) { groups[g].ok = Date.now(); groups[g].fail = false; paint(); }
  function fail(g) { groups[g].fail = true; paint(); }

  // dates with the month as a word ("12. apríla 2028", "12 April 2028"), in Bratislava time for every visitor
  var TZ = 'Europe/Bratislava';
  function longDate(ms) { return new Date(ms).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }); }
  function isoDate(s) { return longDate(Date.parse(String(s).slice(0, 10) + 'T12:00:00Z')); }
  // 24-hour clock + zone; a language can write the zone out (I.tz: [standard, summer], e.g. Slovak "stredoeurópskeho času")
  function clock(ms) {
    var d = new Date(ms);
    if (I.tz) {
      var hm = new Intl.DateTimeFormat(LOC, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(d);
      var off = '';
      try { off = (new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(d).filter(function (p) { return p.type === 'timeZoneName'; })[0] || {}).value; } catch (e) {}
      return hm + ' ' + I.tz[off === 'GMT+2' ? 1 : 0];
    }
    // English: en-GB names the zone (CEST); en-US would print GMT+2 outside the US
    try { return new Intl.DateTimeFormat(/^en/.test(LOC) ? 'en-GB' : LOC, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ, timeZoneName: 'short' }).format(d); }
    catch (e) { return d.toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }); }
  }

  // timestamps, stale (> 5 min) and error states per section
  function paint() {
    var now = Date.now();
    // one notice for the whole page when mempool.space does not answer (price, network and supply all come from it)
    var n = q('#bdNotice'), down = (groups.net.fail && !groups.net.ok) && (groups.supply.fail && !groups.supply.ok);
    if (n) n.hidden = !down;
    qa('.bd-src').forEach(function (p) {
      var gs = p.getAttribute('data-g').split(' '), last = Math.min.apply(null, gs.map(function (g) { return groups[g].ok || 0; }));
      var anyFail = gs.some(function (g) { return groups[g].fail; });
      var t = q('.bd-time', p), btn = q('.bd-retry', p);
      p.classList.toggle('is-stale', !!last && now - last > STALE);
      p.classList.toggle('is-err', anyFail && !last);
      if (last) t.textContent = I.updated + ' ' + clock(last) + (now - last > STALE ? ' · ' + I.stale : '');
      else if (anyFail) t.textContent = I.unavailable;
      if (btn) btn.hidden = !(anyFail && (!last || now - last > STALE));
      // while the notice is up it carries the message and the retry button: a failing line of its groups stays quiet
      p.hidden = !!(n && down && anyFail && !last && gs.every(function (g) { return g === 'price' || g === 'net' || g === 'supply'; }));
    });
    // a slot that never loaded shows a dash; the section line (and for mempool.space the notice at the top) says why
    qa('.sk').forEach(function (s) {
      var box = s.closest('[data-g]') || s.closest('section'); if (!box) return;
      var gs = (box.getAttribute('data-g') || sectionGroup(box)).split(' ');
      if (gs.some(function (g) { return groups[g] && groups[g].fail && !groups[g].ok; })) s.outerHTML = '<span class="bd-na" title="' + esc(I.unavailable) + '">–</span>';
    });
  }
  function sectionGroup(sec) { return { market: 'price', network: 'net', supply: 'supply', macro: 'macro' }[sec.id] || 'price'; }

  // "pred 15 minútami": a unit may be [singular, plural] where the language declines it
  function unit(u, v) { return Array.isArray(u) ? u[v === 1 ? 0 : 1] : u; }
  function ago(ts) {
    var s = Math.max(0, Math.floor(Date.now() / 1000) - ts), v, u;
    if (s < 60) { v = s; u = I.u_s; } else if (s < 3600) { v = Math.floor(s / 60); u = I.u_min; } else { v = Math.floor(s / 3600); u = I.u_h; }
    return I.n_block_ago.replace('{t}', v + ' ' + unit(u, v));
  }
  function supplyAt(h) { var s = 0, sub = 50, r = h + 1; while (r > 0) { var b = Math.min(r, HALVING); s += b * sub; r -= b; sub /= 2; } return s; }

  // source and date under a block, both from the data file: "Zdroj: Yahoo Finance, k 9. decembra 2026"
  function asOfLine(g, d) {
    var el = q('[data-asof="' + g + '"]'); if (!el) return;
    var src = String(d.source || ''), names = PROVIDERS.filter(function (p) { return src.indexOf(p) >= 0; });
    var parts = [];
    if (names.length) parts.push((names.length > 1 ? I.sources : I.src_one) + ': ' + names.join(', '));
    if (d.asOf) parts.push(I.asof.replace('{d}', isoDate(d.asOf)));
    el.textContent = parts.join(', ');
  }

  function renderPrice() {
    if (!st.price) return;
    var p = st.price[cur];
    set('price', money(p, cur));
    // the 24-hour change (CoinGecko) and its label show only together, never the label alone
    var hasChg = !!(st.chg && st.chg[cur] != null);
    if (hasChg) { var c = st.chg[cur]; set('chg', pct(c, 2, true)); qa('[data-k="chg"]').forEach(function (e) { e.className = 'bd-chg ' + (c >= 0 ? 'up' : 'down'); }); }
    qa('[data-k="chg"]').forEach(function (e) { e.parentNode.style.visibility = hasChg ? '' : 'hidden'; });
    set('sats', nf(Math.round(1e8 / p)));
    qa('.bd-cur button').forEach(function (b) { var on = b.getAttribute('data-cur') === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    var lbl = q('[data-k="sats"] .bd-l'); if (lbl) lbl.textContent = cur === 'EUR' ? I.p_sats_eur : I.p_sats;
    if (st.height != null) set('mcap', moneyBig(supplyAt(st.height) * p, cur));
    else if (st.mcap && st.mcap[cur]) set('mcap', moneyBig(st.mcap[cur], cur));
    chart();
  }

  function loadPrice() {
    var a = j(MP + '/v1/prices').then(function (p) { st.price = { USD: p.USD, EUR: p.EUR }; renderPrice(); });
    var b = Promise.resolve();
    if (Date.now() >= cgNext || !st.chg) {
      cgNext = Date.now() + 5 * 60 * 1000;
      b = j(CG + '/simple/price?ids=bitcoin&vs_currencies=usd,eur&include_24hr_change=true&include_market_cap=true').then(function (g) {
        var x = g.bitcoin || {}; if (x.usd_24h_change == null) throw new Error('cg');
        st.chg = { USD: x.usd_24h_change, EUR: x.eur_24h_change }; st.mcap = { USD: x.usd_market_cap, EUR: x.eur_market_cap };
        if (!st.price && x.usd) st.price = { USD: x.usd, EUR: x.eur };
        renderPrice();
      }).catch(function () { cgNext = Date.now() + 60 * 1000; });
    }
    Promise.all([a.catch(function () { return 'x'; }), b.catch(function () { return 'x'; })]).then(function () {
      if (st.price) ok('price'); else fail('price');
    });
  }

  // ---- price chart: CoinGecko daily closes, dates on the axis, lowest and highest with their dates, tooltip ----
  var plot = q('#bdPlot');
  function chartState(s) {
    if (!plot) return;
    plot.setAttribute('data-state', s);
    var e = q('.bd-plot-err', plot); if (e) e.hidden = s !== 'err';
    plot.setAttribute('aria-busy', String(s === 'load'));
  }
  function chart() {
    var key = cur + st.days, h = st.hist[key];
    if (!h) {
      if (st.histErr[key]) { chartState('err'); return; }
      chartState('load');
      if (h === undefined) {
        st.hist[key] = null;
        var c = cur, days = st.days;
        j(CG + '/coins/bitcoin/market_chart?vs_currency=' + c.toLowerCase() + '&days=' + days + '&interval=daily').then(function (d) {
          var v = (d.prices || []).filter(function (x) { return x && isFinite(x[0]) && isFinite(x[1]); }).map(function (x) { return { t: x[0], v: x[1] }; });
          if (v.length < 2) throw new Error('cg'); return v;
        }).then(function (v) { st.hist[key] = v; chart(); }).catch(function () { delete st.hist[key]; st.histErr[key] = true; chart(); });
      }
      return;
    }
    chartState('ok');
    var vals = h.map(function (p) { return p.v; });
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), W = 600, H = 160, pad = 8;
    var iMin = vals.indexOf(mn), iMax = vals.indexOf(mx), last = h[h.length - 1];
    var pts = h.map(function (p, i) { return [i / (h.length - 1) * W, H - pad - (p.v - mn) / (mx - mn || 1) * (H - 2 * pad)]; });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    q('#bdLine').setAttribute('d', line); q('#bdArea').setAttribute('d', line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z');
    q('#bdStart').textContent = longDate(h[0].t); q('#bdEnd').textContent = longDate(last.t);
    q('#bdLow').innerHTML = esc(I.p_min.replace('{n}', st.days)) + ': <b>' + esc(money(mn, cur)) + '</b> <span>(' + esc(longDate(h[iMin].t)) + ')</span>';
    q('#bdHigh').innerHTML = esc(I.p_max.replace('{n}', st.days)) + ': <b>' + esc(money(mx, cur)) + '</b> <span>(' + esc(longDate(h[iMax].t)) + ')</span>';
    q('#bdChartLbl').textContent = I.p_chart.replace('{n}', st.days);
    var sum = q('#bdChartSum');
    if (sum) sum.textContent = I.p_aria.replace('{n}', st.days).replace('{a}', longDate(h[0].t)).replace('{b}', longDate(last.t))
      .replace('{min}', money(mn, cur)).replace('{max}', money(mx, cur)).replace('{last}', money(last.v, cur));
    plot._pts = { h: h, y: pts.map(function (p) { return p[1] / H; }) };
  }
  if (plot) {
    var tip = q('.bd-tip', plot), dot = q('.bd-dot2', plot), cross = q('.bd-cross', plot);
    var hide = function () { plot.classList.remove('is-tip'); };
    var move = function (e) {
      var P = plot._pts; if (!P || plot.getAttribute('data-state') !== 'ok') return;
      var r = q('svg', plot).getBoundingClientRect(), x = Math.min(Math.max(e.clientX - r.left, 0), r.width);
      var i = Math.round(x / r.width * (P.h.length - 1)), p = P.h[i], px = i / (P.h.length - 1) * r.width, py = P.y[i] * r.height;
      tip.innerHTML = '<span>' + esc(longDate(p.t)) + '</span><b>' + esc(money(p.v, cur)) + '</b>';
      cross.style.left = dot.style.left = px + 'px'; dot.style.top = py + 'px';
      tip.style.left = Math.min(Math.max(px, tip.offsetWidth / 2), r.width - tip.offsetWidth / 2) + 'px';
      plot.classList.add('is-tip');
    };
    plot.addEventListener('pointermove', move); plot.addEventListener('pointerdown', move);
    plot.addEventListener('pointerleave', hide); plot.addEventListener('pointercancel', hide);
    var rb = q('.bd-plot-err button', plot);
    if (rb) rb.addEventListener('click', function () { delete st.histErr[cur + st.days]; delete st.hist[cur + st.days]; chart(); });
  }

  function loadNet() {
    var jobs = [
      // one call for the tip: block height (hero) and latest block (network) can't disagree
      j(MP + '/v1/blocks').then(function (bs) {
        var b = bs[0]; if (!b) throw new Error('no block');
        st.height = b.height;
        set('height', nf(b.height)); set('bheight', nf(b.height)); set('bago', ago(b.timestamp));
        set('btx', nf(b.tx_count)); set('bsize', nf(b.size / 1e6, 2) + ' MB');
        set('bminer', esc((b.extras && b.extras.pool && b.extras.pool.name) || I.n_unknown));
        var sup = supplyAt(b.height);
        set('supply', nf(Math.floor(sup)) + ' BTC'); set('suppct', pct(sup / 21e6 * 100, 2));
        qa('[data-k="supbar"]').forEach(function (e) { e.style.width = (sup / 21e6 * 100).toFixed(2) + '%'; });
        var next = (Math.floor(b.height / HALVING) + 1) * HALVING, left = next - b.height;
        set('halving', nf(left)); set('halvsub', I.s_halving_sub.replace('{d}', longDate(Date.now() + left * 600000)));
        renderPrice(); ok('supply');
      }).catch(function () { fail('supply'); throw new Error('blocks'); }),
      j(MP + '/v1/fees/recommended').then(function (f) {
        set('fee', nf(f.fastestFee)); set('ffast', nf(f.fastestFee) + ' sat/vB'); set('f30', nf(f.halfHourFee) + ' sat/vB');
        set('f60', nf(f.hourFee) + ' sat/vB'); set('fmin', nf(f.minimumFee) + ' sat/vB');
        // an empty mempool gives the same fee for every priority: one line instead of four equal rows
        var eq = f.fastestFee === f.halfHourFee && f.halfHourFee === f.hourFee && f.hourFee === f.minimumFee;
        qa('.bd-fees').forEach(function (c) { var p = q('.bd-feeseq', c), dl = q('dl', c); p.textContent = I.fees_equal.replace('{n}', nf(f.fastestFee)); p.hidden = !eq; dl.hidden = eq; });
      }),
      j(MP + '/v1/mining/hashrate/3d').then(function (m) {
        set('hash', nf(m.currentHashrate / 1e18) + ' EH/s');
        set('diff', nf(m.currentDifficulty / 1e12, 2) + ' T');
      }),
      j(MP + '/v1/difficulty-adjustment').then(function (d) {
        set('adj', pct(d.difficultyChange, 2, true));
        set('adjpct', pct(d.progressPercent, 1)); set('adjleft', nf(d.remainingBlocks));
        set('adjdate', longDate(d.estimatedRetargetDate));
        qa('[data-k="adjbar"]').forEach(function (e) { e.style.width = Math.min(100, d.progressPercent).toFixed(1) + '%'; });
      })
    ];
    var settled = jobs.map(function (p) { return p.then(function () { return 1; }, function () { return 0; }); });
    Promise.all(settled).then(function (r) { if (r.indexOf(1) >= 0) ok('net'); else fail('net'); });
  }

  // asset-returns.json is read once: the macro panel and the gold card's year-to-date pair show the same numbers
  var arP = null;
  function assetReturns() { return arP || (arP = j(I.raw).catch(function () { return j(I.local); }).catch(function (e) { arP = null; throw e; })); }
  function ytdOf(d, tk) {
    var r = null; (d && d.rows || []).forEach(function (x) { if (x.ticker === tk) r = x; });
    return r && r.returns && r.returns.length ? r.returns[r.returns.length - 1] * 100 : null;
  }

  function loadMacro() {
    var box = q('[data-g="macro"]'); if (!box) return;
    assetReturns().then(function (d) {
      var by = {}; (d.rows || []).forEach(function (r) { by[r.ticker] = r; });
      ['BTC', 'GLD', 'SPY', 'BND'].forEach(function (tk) {
        var y = ytdOf(d, tk); if (y == null) return;
        set('ytd-' + tk, '<span class="' + (y >= 0 ? 'up' : 'down') + '">' + pct(y, 1, true) + '</span>');
      });
      asOfLine('macro', d);
      if (window.VBFresh) VBFresh.show(box, d.asOf);
      ok('macro');
    }).catch(function () { var e = q('[data-asof="macro"]'); if (e) e.textContent = I.unavailable; fail('macro'); });
  }

  // Bitcoin vs gold teaser: data/bitcoin-vs-commodities.json (commodities-build, daily)
  function loadGold() {
    var box = q('[data-g="gold"]'); if (!box) return;
    var ar = assetReturns().catch(function () { return null; });
    j(I.goldRaw).catch(function () { return j(I.goldLocal); }).then(function (d) { return ar.then(function (a) { return [d, a]; }); }).then(function (both) {
      var d = both[0], a = both[1];
      var by = {}; (d.assets || []).forEach(function (x) { by[x.id] = x; });
      var two = function (b, g) {
        return '<span class="' + (b >= 0 ? 'up' : 'down') + '">' + pct(b, 1, true) + '</span> <span class="bd-vs">·</span> <span class="' + (g >= 0 ? 'up' : 'down') + '">' + pct(g, 1, true) + '</span>';
      };
      // year to date from asset-returns.json (BTC and the gold ETF GLD), so it matches the macro panel above;
      // 1 year and the ratio stay on bitcoin-vs-commodities.json
      var yb = ytdOf(a, 'BTC'), yg = ytdOf(a, 'GLD'), fromAr = yb != null && yg != null;
      set('g-ytd', fromAr ? two(yb, yg) : two(by.btc.periods.ytd.usd * 100, by.gold.periods.ytd.usd * 100));
      set('g-1y', two(by.btc.periods.y1.usd * 100, by.gold.periods.y1.usd * 100));
      set('g-ratio', nf(d.ratio.gold.current, 1) + ' <small>' + esc(I.g_oz) + '</small>');
      asOfLine('gold', d);
      var line = q('[data-asof="gold"]');
      if (fromAr && line && a.asOf && a.asOf !== d.asOf) line.textContent += '. ' + I.g_ytd_asof.replace('{d}', isoDate(a.asOf));
      if (window.VBFresh) VBFresh.show(box, d.asOf);
      ok('gold');
    }).catch(function () { var e = q('[data-asof="gold"]'); if (e) e.textContent = I.unavailable; fail('gold'); });
  }

  qa('.bd-cur button').forEach(function (b) { b.addEventListener('click', function () { cur = b.getAttribute('data-cur'); try { localStorage.setItem('vb-bd-cur', cur); } catch (e) {} renderPrice(); }); });
  qa('.bd-range [data-days]').forEach(function (b) { b.addEventListener('click', function () {
    st.days = +b.getAttribute('data-days');
    qa('.bd-range [data-days]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    chart();
  }); });
  qa('.bd-retry').forEach(function (b) { b.addEventListener('click', function () { st.histErr = {}; refresh(); loadMacro(); loadGold(); }); });

  function refresh() { loadPrice(); loadNet(); }
  refresh(); loadMacro(); loadGold();
  setInterval(refresh, 60000);
  setInterval(paint, 30000);
})();
