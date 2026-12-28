/* Bitcoin realized price (realized-price.html, EN + SK).
   Reads data/realized-price.json (GitHub raw first, then the local copy): {asOf, start, price[], realized[]},
   one value per day from `start`. Re-renders the tiles and the table of periods below the realized price
   that the builder pre-filled, and draws the chart (plain SVG, log y, shaded periods, crosshair tooltip).
   Strings: #rp-i18n ("c_*" keys + below_lead), config: #rp-cfg. */
(function () {
  'use strict';
  var I, CFG;
  try { I = JSON.parse(document.getElementById('rp-i18n').textContent); CFG = JSON.parse(document.getElementById('rp-cfg').textContent); } catch (e) { return; }
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var LOC = CFG.locale, data = null, dates = null, range = 0;

  function nf(v, d) { return new Intl.NumberFormat(LOC, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v); }
  function money(v) { var d = v < 10 ? 2 : 0, s = nf(v, d); return CFG.lang === 'en' ? '$' + s : s + ' $'; }
  function pct(v, d) { return nf(v * 100, d == null ? 1 : d) + (CFG.pctSpace ? ' %' : '%'); }
  function dateStr(iso) { return new Date(iso + 'T00:00:00Z').toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function dayIso(i) { return new Date(Date.parse(data.start + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10); }

  // runs of days with price < realized; breaks <= mergeGap merged, runs < minDays dropped unless still going (same rule as build_rp.py)
  function periods(all) {
    var P = data.price, R = data.realized, runs = [], last = P.length - 1;
    for (var i = 0; i <= last; i++) {
      if (P[i] < R[i]) {
        if (runs.length && i - runs[runs.length - 1][1] <= CFG.mergeGap) runs[runs.length - 1][1] = i;
        else runs.push([i, i]);
      }
    }
    return all ? runs : runs.filter(function (r) { return r[1] - r[0] + 1 >= CFG.minDays || r[1] === last; });
  }

  function tiles() {
    var n = data.price.length - 1, p = data.price[n], r = data.realized[n], gap = p / r - 1;
    var set = function (k, v, sub) { var e = q('[data-k="' + k + '"]'); if (!e) return; q('.bd-v', e).innerHTML = v; if (sub != null) q('.bd-s', e).textContent = sub; };
    set('price', money(p)); set('realized', money(r)); set('mvrv', nf(p / r, 2));
    set('gap', '<span class="' + (gap >= 0 ? 'pos' : 'neg') + '">' + (gap >= 0 ? '+' : '−') + pct(Math.abs(gap)) + '</span>', gap >= 0 ? I.c_above : I.c_below);
  }
  function table() {
    var P = data.price, R = data.realized, last = P.length - 1, h = '', below = 0;
    for (var i = 0; i <= last; i++) if (P[i] < R[i]) below++;
    periods(false).reverse().forEach(function (r) {
      var low = Infinity; for (var i = r[0]; i <= r[1]; i++) low = Math.min(low, P[i] / R[i]);
      var now = r[1] === last;
      h += '<tr' + (now ? ' class="rp-now"' : '') + '><td>' + dateStr(dayIso(r[0])) + '</td><td>' + (now ? esc(I.c_ongoing) : dateStr(dayIso(r[1]))) +
        '</td><td>' + nf(r[1] - r[0] + 1) + '</td><td>' + nf(low, 2) + '</td></tr>';
    });
    q('#rpRows').innerHTML = h;
    q('#rpBelowLead').textContent = I.below_lead.replace('{p}', pct(below / P.length, 0));
  }

  // ----- chart -----
  function fmtTick(y) {
    if (y >= 10000) return new Intl.NumberFormat(LOC, { notation: 'compact', maximumFractionDigits: 1 }).format(y);
    return y < 1 ? new Intl.NumberFormat(LOC, { maximumSignificantDigits: 1 }).format(y) : nf(y, 0);
  }
  function logTicks(lo, hi) {
    var t = [], e = Math.floor(Math.log10(lo));
    for (; e <= Math.ceil(Math.log10(hi)); e++) [1, 2, 5].forEach(function (m) { var x = m * Math.pow(10, e); if (x >= lo && x <= hi) t.push(x); });
    while (t.length > 8) t = t.filter(function (x, i) { return i % 2 === 0; });
    return t;
  }
  function draw() {
    var svg = q('#rpChart'), tip = q('#rpTip'), N = data.price.length, from = 0;
    if (range) { var f = new Date(data.asOf + 'T00:00:00Z'); f.setUTCFullYear(f.getUTCFullYear() - range); from = Math.max(0, Math.round((f - Date.parse(data.start + 'T00:00:00Z')) / 864e5)); }
    var W = svg.clientWidth || 600, H = svg.clientHeight || 320, Pd = { l: 58, r: 14, t: 12, b: 28 };
    var span = N - 1 - from, step = Math.max(1, Math.floor(span / Math.min(1400, (W - Pd.l - Pd.r) * 2))), idx = [];
    for (var i = from; i < N; i += step) idx.push(i);
    if (idx[idx.length - 1] !== N - 1) idx.push(N - 1);
    var lo = Infinity, hi = -Infinity;
    idx.forEach(function (i) { [data.price[i], data.realized[i]].forEach(function (y) { if (y > 0) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }); });
    var ly0 = Math.log10(lo) - 0.04, ly1 = Math.log10(hi) + 0.04, ticks = logTicks(Math.pow(10, ly0), Math.pow(10, ly1));
    // left margin fits the longest y label (11 px mono, ~6.7 px a character): "100 tis." is wider than "100K"
    Pd.l = Math.max(40, Math.ceil(12 + 6.7 * Math.max.apply(null, ticks.map(function (y) { return fmtTick(y).length; }))));
    var X = function (i) { return Pd.l + (W - Pd.l - Pd.r) * (i - from) / Math.max(1, span); };
    var Y = function (y) { return Pd.t + (H - Pd.t - Pd.b) * (1 - (Math.log10(y) - ly0) / (ly1 - ly0)); };
    var h = '';
    periods(true).forEach(function (r) {
      if (r[1] < from) return;
      var a = Math.max(r[0], from), b = r[1];
      h += '<rect class="zone" x="' + X(a).toFixed(1) + '" y="' + Pd.t + '" width="' + Math.max(1, X(b + 1 > N - 1 ? b : b + 1) - X(a)).toFixed(1) + '" height="' + (H - Pd.t - Pd.b) + '"/>';
    });
    ticks.forEach(function (y) {
      h += '<line class="grid" x1="' + Pd.l + '" x2="' + (W - Pd.r) + '" y1="' + Y(y).toFixed(1) + '" y2="' + Y(y).toFixed(1) + '"/><text class="ax" x="' + (Pd.l - 8) + '" y="' + (Y(y) + 4).toFixed(1) + '" text-anchor="end">' + fmtTick(y) + '</text>';
    });
    // x labels: years (or months for the 1-year view), ~56 px apart
    var lab = [], seen = {}, byYear = span > 500;
    for (var k = from; k < N; k++) {
      var d = dayIso(k), key = byYear ? d.slice(0, 4) : d.slice(0, 7);
      if (!seen[key] && (byYear ? d.slice(5) === '01-01' : d.slice(8) === '01')) { seen[key] = 1; lab.push([k, byYear ? key : new Date(d + 'T00:00:00Z').toLocaleDateString(LOC, { month: 'short', timeZone: 'UTC' })]); }
    }
    var ls = 1, maxL = Math.max(2, Math.floor((W - Pd.l - Pd.r) / 56));
    while (lab.length / ls > maxL) ls++;
    lab.forEach(function (l, j) { if (j % ls === 0) h += '<text class="ax" x="' + X(l[0]).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + l[1] + '</text>'; });
    ['realized', 'price'].forEach(function (s) {
      var d = '';
      idx.forEach(function (i, j) { d += (j ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(data[s][i]).toFixed(1); });
      h += '<path class="ln" stroke="' + CFG.colors[s] + '" d="' + d + '"/>';
    });
    h += '<g class="hover" style="display:none"><line class="xh" y1="' + Pd.t + '" y2="' + (H - Pd.b) + '"/><circle class="dot" r="4" fill="' + CFG.colors.realized + '"/><circle class="dot" r="4" fill="' + CFG.colors.price + '"/></g>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = h;
    var hover = q('.hover', svg), line = q('.xh', svg), dots = qa('.dot', svg), box = svg.parentNode;
    function move(ev) {
      var rc = svg.getBoundingClientRect(), x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rc.left;
      var i = Math.round(from + (x - Pd.l) / (W - Pd.l - Pd.r) * span); i = Math.max(from, Math.min(N - 1, i));
      var p = data.price[i], r = data.realized[i];
      hover.style.display = ''; line.setAttribute('x1', X(i)); line.setAttribute('x2', X(i));
      dots[0].setAttribute('cx', X(i)); dots[0].setAttribute('cy', Y(r)); dots[1].setAttribute('cx', X(i)); dots[1].setAttribute('cy', Y(p));
      tip.innerHTML = '<b>' + dateStr(dayIso(i)) + '</b>' +
        '<div><span><i style="background:' + CFG.colors.price + '"></i>' + esc(I.c_s_price) + '</span><span>' + money(p) + '</span></div>' +
        '<div><span><i style="background:' + CFG.colors.realized + '"></i>' + esc(I.c_s_realized) + '</span><span>' + money(r) + '</span></div>' +
        '<div><span>' + esc(I.c_s_mvrv) + '</span><span>' + nf(p / r, 2) + '</span></div>';
      tip.style.display = 'block';
      var left = X(i) + 14; if (left + tip.offsetWidth > W) left = X(i) - tip.offsetWidth - 14;
      tip.style.left = (left + 10) + 'px'; tip.style.top = '16px';
    }
    function out() { hover.style.display = 'none'; tip.style.display = 'none'; }
    svg.onmousemove = move; svg.onmouseleave = out; svg.ontouchstart = move; svg.ontouchmove = move; svg.ontouchend = out;
  }

  function render() {
    tiles(); table(); draw();
    q('#rpAsOf').textContent = I.c_asof.replace('{d}', dateStr(data.asOf));
    if (window.VBFresh) VBFresh.show(q('#rpAsOf').parentNode, data.asOf);
  }
  var on0 = q('#rpRange .seg-btn.on'); if (on0) range = +on0.getAttribute('data-r');   // the default range is the button marked .on in the HTML
  qa('#rpRange .seg-btn').forEach(function (b) { b.addEventListener('click', function () {
    range = +b.getAttribute('data-r'); qa('#rpRange .seg-btn').forEach(function (x) { x.classList.toggle('on', x === b); }); if (data) draw();
  }); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (data) draw(); }, 150); });

  function load(i) {
    var src = [CFG.raw, CFG.local];
    if (i >= src.length) {
      q('#rpAsOf').textContent = I.c_unavailable;
      if (window.VBFresh) VBFresh.show(q('#rpAsOf').parentNode, CFG.asOf || null);
      return;
    }
    fetch(src[i], { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { if (!d || !d.price || !d.realized || d.price.length !== d.realized.length) throw new Error('bad'); data = d; render(); })
      .catch(function () { load(i + 1); });
  }
  load(0);
})();
