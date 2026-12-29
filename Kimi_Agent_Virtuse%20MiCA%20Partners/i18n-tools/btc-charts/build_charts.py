#!/usr/bin/env python3
"""Build the Bitcoin Data chart pages that are calculated from the daily price (design v2), EN and SK:
ma-50-200d, ma-50w, rsi, days-since-ath, bear-markets, quarterly-returns, sharpe-ratio, us-m2, equities-correlation, mvrv-z-score, us-etf-average-price.

usage: python3 build_charts.py [en sk ...]      (texts: <lang>.json next to this file)

Data: data/realized-price.json (price[] = one USD close per day, CoinMetrics PriceUSD; realized-build/build.mjs).
us-m2 and equities-correlation also read data/btc-m2-equities.json (US M2 from FRED, S&P 500 and Nasdaq 100 from
Yahoo Finance; btc-charts-build/build.mjs), mvrv-z-score reads data/btc-mvrv.json (daily market cap, same builder),
us-etf-average-price reads data/btc-etf.json (daily dollar volume of the US spot ETFs, same builder).
All calculations live in /btc-charts.js. This builder runs that same file in Node to pre-render the tiles and
tables, so crawlers and no-JS readers see real numbers; in the browser the script re-renders them from the live
JSON (raw.githubusercontent first, the local copy as fallback) and draws the chart.
Shared strings (breadcrumbs, range buttons, FAQ and methodology headings, disclaimer) come from
the "shared" block of this builder's <lang>.json (cs, de, pl, hu, fr, es, uk, ru) or i18n-tools/realized-price/<lang>.json (en, sk), the Brief card and the related-card texts from i18n-tools/bitcoin-data/<lang>.json.
Also maintains the pages' <url> blocks in sitemap.xml (markers BC:START/END).
The hub lists the pages for the languages in build_bitcoin_data.py (BC).
"""
import datetime, html, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(TOOLS, 'fee-index'))
import build_fee_index as F
sys.path.insert(0, TOOLS)
import cluster_links   # EN + SK links to the older tools, the glossary and a story
C, B, SITE, ORIGIN = F.C, F.B, F.SITE, F.ORIGIN
LANGS = F.LANGS   # en, de, sk, cs, pl, hu, uk, ru, fr, es (hreflang order)
JS_V = '7'
RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/realized-price.json'
DATA = json.load(open(os.path.join(SITE, 'data', 'realized-price.json')))
# charts that load a second data file -> (file in data/, what the Dataset measures besides the Bitcoin price)
EXTRA = {'m2': ('btc-m2-equities.json', ['US M2 money stock (USD, seasonally adjusted)']),
         'corr': ('btc-m2-equities.json', ['S&P 500 index', 'Nasdaq 100 index']),
         'mvrv': ('btc-mvrv.json', ['Bitcoin market capitalisation (USD)', 'Bitcoin realized capitalisation (USD)']),
         'etf': ('btc-etf.json', ['Daily dollar trading volume of US spot Bitcoin ETFs (USD)'])}
raw2 = lambda ch: RAW.replace('realized-price.json', EXTRA[ch][0])
# chart id -> (page, accent of its hub category, hub card key, has an SVG chart, has range buttons)
CHARTS = {
    'ma':     ('ma-50-200d.html',        'orange', 'c_ma50',   True,  True),
    'qr':     ('quarterly-returns.html', 'orange', 'c_qr',     False, False),
    'ma50w':  ('ma-50w.html',            'indigo', 'c_ma50w',  True,  True),
    'rsi':    ('rsi.html',               'pink',   'c_rsi',    True,  True),
    'dsa':    ('days-since-ath.html',    'pink',   'c_dsa',    True,  True),
    'bear':   ('bear-markets.html',      'indigo', 'c_bear',   True,  False),
    'sharpe': ('sharpe-ratio.html',      'teal',   'c_sharpe', True,  True),
    'm2':     ('us-m2.html',             'teal',   'c_m2',     True,  True),
    'corr':   ('equities-correlation.html', 'teal', 'c_corr',  True,  True),
    'mvrv':   ('mvrv-z-score.html',      'indigo', 'c_mvrv',   True,  True),
    'etf':    ('us-etf-average-price.html', 'indigo', 'c_etf', True,  False),
}
SHARED = ['crumb_home', 'crumb_data', 'noscript', 'c_asof', 'c_unavailable', 'c_ongoing', 'c_r_1y', 'c_r_4y', 'c_r_all', 'c_s_price',
          'faq_h2_a', 'faq_h2_b', 'method_h2_a', 'method_h2_b', 'rel_h2_a', 'disclaimer', 'q5', 'a5', 'rel_data_t', 'rel_data_p', 'method_link_data']
esc = html.escape

CSS = '''<style>
.page-bc .buy-hero2 h1 .h1-grey{display:block}
.bc-asof{margin-top:22px;font-size:13px;color:var(--muted);text-align:center}
.bc-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:26px;text-align:left}
.bc-tiles .bd-v{font-size:28px}
.bc-tiles .bd-s{font-size:12px;color:var(--muted)}
.bc-ctrl{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:14px;min-height:20px}
.bc-ctrl .seg{margin:0}
.bc-key{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13px;color:var(--text)}
.bc-key span{display:inline-flex;align-items:center;gap:7px}
.bc-key i{width:14px;height:3px;border-radius:2px;background:var(--c)}
.bc-chartbox{position:relative;border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px 10px 8px}
.bc-chart{display:block;width:100%;height:400px}
.bc-chart .grid{stroke:rgba(255,255,255,.07);stroke-width:1}
.bc-chart .grid.zero{stroke:rgba(255,255,255,.28)}
.bc-chart .ax{fill:var(--muted);font:500 11px var(--mono)}
.bc-chart .ln{fill:none;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.bc-chart .ln.bold{stroke-width:2.8}
.bc-chart .zone{fill:rgba(255,255,255,.05)}
.bc-chart .mk{stroke:#141414;stroke-width:1.5}
.bc-chart .xh{stroke:rgba(255,255,255,.35);stroke-width:1;stroke-dasharray:3 3}
.bc-chart .dot{stroke:#141414;stroke-width:2}
.bc-tip{position:absolute;pointer-events:none;background:#1c1c1c;border:1px solid var(--line-strong);border-radius:10px;padding:8px 10px;font-size:12px;line-height:1.5;color:var(--text);min-width:180px;z-index:3;display:none}
.bc-tip b{display:block;font:600 11px var(--mono);color:var(--muted);margin-bottom:4px}
.bc-tip div{display:flex;justify-content:space-between;gap:14px}
.bc-tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
.bc-note{font-size:12px;color:var(--muted);margin:14px 0 0;line-height:1.6;max-width:860px}
.bc-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--card);max-width:860px}
.bc-wrap.scroll{max-height:520px;overflow-y:auto}
.bc-table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
.bc-table th,.bc-table td{padding:10px 14px;text-align:right;border-bottom:1px solid var(--line)}
.bc-table th:first-child,.bc-table td:first-child{text-align:left}
.bc-t-ma th:nth-child(2),.bc-t-ma td:nth-child(2),.bc-t-dsa th:nth-child(2),.bc-t-dsa td:nth-child(2),.bc-t-etf th:nth-child(2),.bc-t-etf td:nth-child(2){text-align:left}
.bc-table thead th{font:600 12px var(--sans);color:var(--muted);position:sticky;top:0;background:var(--card);z-index:1}
.bc-table tbody tr:last-child td,.bc-table tbody tr:last-child th{border-bottom:0}
.bc-table tr.bc-now td{color:var(--text);font-weight:600}
.bc-t-qr{max-width:none}
.bc-t-qr th,.bc-t-qr td{text-align:center;border-bottom:0;padding:9px 10px}
.bc-t-qr tbody{font-weight:600}
.bc-t-qr tbody th{font:600 13px var(--mono);color:var(--muted);text-align:left}
.bc-t-qr td{border:2px solid var(--card);border-radius:8px;color:#fff}
.bc-t-qr td.bc-nil{color:var(--muted);font-weight:400}
.bc-t-qr td.bc-open{font-style:italic}
.bc-t-qr tr.bc-agg td{color:var(--text);font-weight:500;background:rgba(255,255,255,.04)}
.bc-t-qr tr.bc-agg th{font-family:var(--sans)}
.bc-method p{color:var(--muted);font-size:15px;line-height:1.65;max-width:860px;margin:0 0 12px}
.pos{color:#b8f0c8}.neg{color:#ffc4c4}
@media (max-width:900px){.bc-tiles{grid-template-columns:1fr 1fr}.bc-chart{height:320px}}
@media (max-width:600px){.bc-tiles .bd-v{font-size:22px}.bc-chart{height:270px}.bc-table{font-size:13px}.bc-table th,.bc-table td{padding:8px 9px}.bc-t-qr th,.bc-t-qr td{padding:8px 5px;font-size:12px}}
</style>
'''

NODE = '''
const m = require(process.argv[1]), fs = require('fs');
const inp = JSON.parse(fs.readFileSync(0, 'utf8')), data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = {};
for (const k of Object.keys(inp)) { data.x = inp[k].x ? JSON.parse(fs.readFileSync(inp[k].x, 'utf8')) : null; const p = m.parts(data, inp[k].cfg, inp[k].strings); out[k] = { tiles: p.tiles, rows: p.rows, asOf: p.asOf || data.asOf }; }
process.stdout.write(JSON.stringify(out));
'''



_LD = {}
def long_date(iso, L):
    """The data date as btc-charts.js writes it (toLocaleDateString, month as a word), so the HTML before the
    script runs reads the same: "8. decembra 2026", not "8. 12. 2026" (Slovak text rules)."""
    key = (iso, L)
    if key not in _LD:
        loc = B.LOCALE.get(L, 'en-US')
        _LD[key] = subprocess.run(['node', '-e', "process.stdout.write(new Date(process.argv[1] + 'T00:00:00Z').toLocaleDateString(process.argv[2], "
                                   "{day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}))", iso, loc],
                                  check=True, capture_output=True, text=True).stdout
    return _LD[key]

def texts(L):
    """Per chart: shared strings + this builder's common strings + the chart's own."""
    hub = json.load(open(os.path.join(TOOLS, 'bitcoin-data', L + '.json')))
    own = json.load(open(os.path.join(HERE, L + '.json')))
    # shared strings: the "shared" block here (cs, de, pl, hu, fr, es, uk, ru), else the realized-price texts (en, sk)
    rp = own['shared'] if 'shared' in own else json.load(open(os.path.join(TOOLS, 'realized-price', L + '.json')))
    base = {k: v for k, v in hub.items() if k.startswith('b_') or k == 'email'}
    base.update({k: rp[k] for k in SHARED})
    base.update(own['common'])
    out = {}
    for ch in CHARTS:
        t = dict(base); t.update(own[ch])
        t['_hub'] = hub
        out[ch] = t
    return out


def cfg_for(ch, L):
    c = {'chart': ch, 'lang': L, 'locale': B.LOCALE.get(L, 'en-US'), 'pctSpace': L in C.PCT_SPACE,
         'raw': RAW, 'local': '/data/realized-price.json', 'asOf': DATA['asOf']}
    if ch in EXTRA:
        c.update({'raw2': raw2(ch), 'local2': '/data/' + EXTRA[ch][0]})
    return c


def strings_for(t):
    return {k: v for k, v in t.items() if k.startswith('c_')}


def prerender(L, T):
    """Tiles and table rows from btc-charts.js itself (one Node run per language)."""
    inp = {ch: {'cfg': cfg_for(ch, L), 'strings': strings_for(T[ch]), 'x': os.path.join(SITE, 'data', EXTRA[ch][0]) if ch in EXTRA else None} for ch in CHARTS}
    r = subprocess.run(['node', '-e', NODE, os.path.join(SITE, 'btc-charts.js'), os.path.join(SITE, 'data', 'realized-price.json')], input=json.dumps(inp), capture_output=True, text=True)
    if r.returncode:
        sys.exit('node: ' + r.stderr)
    return json.loads(r.stdout)


def build(L, ch, t, pre):
    PAGE, accent, _, has_chart, has_range = CHARTS[ch]
    loc = '/' if L == 'en' else '/%s/' % L
    page = loc + PAGE
    shell = os.path.join(SITE, PAGE if L == 'en' else os.path.join(L, PAGE))
    alts = [(x, ('/' if x == 'en' else '/%s/' % x) + PAGE) for x in LANGS] + [('x-default', '/' + PAGE)]
    faq = [tuple(x) for x in t['faq']] + [(t['q5'], t['a5'])]
    ld = {'@context': 'https://schema.org', '@graph': F.org_ld() + [
        F.crumbs_ld([(t['crumb_home'], loc), (t['crumb_data'], loc + 'bitcoin-data.html'), (t['crumb_page'], page)]),
        {'@type': 'Dataset', 'name': t['ds_name'], 'description': t['ds_desc'], 'url': ORIGIN + page,
         'dateModified': DATA['asOf'], 'temporalCoverage': DATA['start'] + '/..',
         'variableMeasured': ['Bitcoin price (USD)'] + (EXTRA[ch][1] if ch in EXTRA else []),
         'creator': {'@id': ORIGIN + '/#org'}, 'isAccessibleForFree': True, 'inLanguage': L,
         'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': u} for u in [RAW] + ([raw2(ch)] if ch in EXTRA else [])]},
        F.faq_ld([(F.plain(q), F.plain(a)) for q, a in faq])]}
    out = F.head(L, t['title'], t['description'], page, alts, ld, og_alt=t['og_alt'], title_max=60)
    out = out.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com", 1)
    out = out.replace('</head>', CSS + '</head>', 1)
    # languages without these pages: the language menu goes to their Bitcoin Data hub
    nav, foot = F.chrome(L, lambda x: ('/' if x == 'en' else '/%s/' % x) + (PAGE if x in LANGS else 'bitcoin-data.html'), comma=False)
    nav = nav.replace('<div class="nav-group current" id="ng-services">', '<div class="nav-group" id="ng-services">')
    nav = nav.replace('<div class="nav-group" id="ng-learn">', '<div class="nav-group current" id="ng-learn">')
    nav = re.sub(r'(<a href="%sbitcoin-data\.html")' % re.escape(loc), r'\1 aria-current="page"', nav, count=1)

    faq_html = '\n    '.join('<details%s><summary>%s</summary><p>%s</p></details>' % (' open' if i == 0 else '', esc(q, False), a) for i, (q, a) in enumerate(faq))
    hub = t['_hub']
    rel = [(loc + CHARTS[x][0], hub[CHARTS[x][2]], hub[CHARTS[x][2] + '_p']) for x in CHARTS if x != ch]
    rel.append((loc + 'bitcoin-data.html', t['rel_data_t'], t['rel_data_p']))
    rcards = ''.join('<a class="gcard" href="%s"><b>%s</b><span>%s</span></a>' % x for x in rel)

    tiles = ''.join('<div class="bd-m" data-k="t%d"><span class="bd-l">%s</span><b class="bd-v">%s</b><span class="bd-s">%s</span></div>' % (
        i + 1, t['t'][i], v, s) for i, (v, s) in enumerate(pre['tiles']))
    thead = '<thead><tr>%s</tr></thead>' % ''.join('<th scope="col">%s</th>' % c for c in t.get('cols', []))
    table = '<div class="bc-wrap%s"><table class="bc-table bc-t-%s">%s<tbody id="bcRows">%s</tbody></table></div>' % (
        ' scroll' if ch in ('ma', 'ma50w') else '', ch, thead, pre['rows']) if pre['rows'] else ''

    head2 = lambda a, b: '<div class="sec-head one"><div class="sec-copy"><h2>%s <span>%s</span></h2></div></div>' % (a, b)
    if has_chart:
        rng = ('<span class="seg" role="group" id="bcRange"><button type="button" class="seg-btn" data-r="1">%s</button>'
               '<button type="button" class="seg-btn on" data-r="4">%s</button><button type="button" class="seg-btn" data-r="0">%s</button></span>' % (
                   t['c_r_1y'], t['c_r_4y'], t['c_r_all'])) if has_range else ''
        chart = '''<div class="bc-ctrl">%s<div class="bc-key" id="bcKey"></div></div>
    <div class="bc-chartbox"><svg class="bc-chart" id="bcChart" role="img" aria-label="%s"></svg><div class="bc-tip" id="bcTip"></div></div>''' % (rng, esc(t['c_chart_aria']))
        tsec = '''
  <!-- 3. TABLE -->
  <section id="table">
    %s
    <p class="sp-lead" style="margin:-20px 0 22px">%s</p>
    %s
    <p class="bc-note">%s</p>
  </section>
''' % (head2(t['table_h2_a'], t['table_h2_b']), t['table_lead'], table, t['table_note']) if table else ''
    else:   # quarterly returns: the table is the chart
        chart, tsec = table, ''

    out += '''<body class="page-buy page-data page-bc no-split">
{nav}

<main class="wrap bd-v3 bd-acc-{accent}" id="top">

  <!-- 1. HERO + latest values -->
  <div class="buy-hero2 pf-hero">
    <div class="eyebrow"><i></i>{eyebrow}</div>
    <h1>{h1} <span class="h1-grey">{h1g}</span></h1>
    <p class="sp-lead">{lead}</p>
    <div class="bc-tiles">{tiles}</div>
    <p class="bc-asof"><span id="bcAsOf">{asof}</span> · {src_short}</p>
  </div>
  <noscript><p class="pf-noscript">{noscript}</p></noscript>

  <!-- 2. CHART -->
  <section id="chart">
    {chead}
    {chart}
    <p class="bc-note">{cnote}</p>
  </section>
{tsec}
  <!-- 4. FAQ -->
  <section id="faq" class="qa">
    {qhead}
    {faq}
  </section>

  <!-- 5. METHODOLOGY -->
  <section id="methodology" class="bc-method">
    {mhead}
    <p>{m1}</p>
    <p>{msrc}</p>
    <p class="bd-links"><a href="{data_url}">{m_link_data} →</a></p>{more}
  </section>

  <!-- 6. BRIEF -->
  {brief}

  <!-- 7. RELATED -->
  <section id="related">
    {rhead}
    <div class="gcards">{rcards}</div>
    <p class="tx-fine fi-disc">{disclaimer}</p>
  </section>

  {foot}
</main>

<script type="application/json" id="bc-i18n">{i18n}</script>
<script type="application/json" id="bc-cfg">{cfg}</script>
'''.format(nav=nav, accent=accent, eyebrow=t['eyebrow'], h1=t['h1'], h1g=t['h1_grey'], lead=t['lead'], tiles=tiles,
           asof=t['c_asof'].replace('{d}', long_date(pre['asOf'], L)), src_short=t.get('src_short', 'CoinMetrics'), noscript=t['noscript'],
           chead=head2(t['chart_h2_a'], t['chart_h2_b']), chart=chart, cnote=t['chart_note'], tsec=tsec,
           qhead=head2(t['faq_h2_a'], t['faq_h2_b']), faq=faq_html,
           mhead=head2(t['method_h2_a'], t['method_h2_b']), m1=t['method_p1'], msrc=t['method_src'],
           data_url=loc + 'bitcoin-data.html', m_link_data=t['method_link_data'], more=cluster_links.line(L, PAGE),
           brief=F.brief_card(L, t, 'bc_%s_brief' % ch), rhead=head2(t['rel_h2_a'], t['rel_h2_b']), rcards=rcards, disclaimer=t['disclaimer'], foot=foot,
           i18n=json.dumps(strings_for(t), ensure_ascii=False).replace('</', '<\\/'), cfg=json.dumps(dict(cfg_for(ch, L), asOf=pre['asOf'])).replace('</', '<\\/'))
    sc = C.scripts('/')
    out += sc.replace('<script src="/site-v2.js', '<script src="/data-freshness.js?v=2" defer></script>\n<script src="/btc-charts.js?v=%s" defer></script>\n<script src="/site-v2.js' % JS_V, 1)
    F.check_text(out, '%s %s' % (L, PAGE))
    open(shell, 'w').write(C.finalize(out, shell))
    print('%-34s %6d bytes' % (page, len(out)))


def sitemap():
    """One <url> per page and language with the hreflang alternates, inside its own markers (before TOOLS)."""
    sys.path.insert(0, os.path.join(os.path.dirname(SITE), 'seo-ops'))
    from sitemap_lastmod import lastmod_for
    sm = os.path.join(SITE, 'sitemap.xml'); s = open(sm, encoding='utf-8').read()
    today = datetime.date.today().isoformat()
    old = re.search(r'<!-- BC:START -->.*?<!-- BC:END -->\n', s, re.S)
    prev = dict(re.findall(r'<loc>([^<]+)</loc>\n    <lastmod>([^<]+)</lastmod>', old.group(0))) if old else {}
    rows = ['<!-- BC:START -->']
    for ch in CHARTS:
        PAGE = CHARTS[ch][0]
        url = lambda l: ORIGIN + ('/' if l == 'en' else '/%s/' % l) + PAGE
        alts = ''.join('\n    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (l, url(l)) for l in LANGS)
        alts += '\n    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % url('en')
        for l in LANGS:
            u = url(l)
            rows.append('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.6</priority>%s\n  </url>' % (
                u, lastmod_for(PAGE if l == 'en' else '%s/%s' % (l, PAGE)) or prev.get(u, today), alts))
    rows.append('<!-- BC:END -->\n')
    block = '\n'.join(rows)
    n = s[:old.start()] + block + s[old.end():] if old else s.replace('<!-- TOOLS:START -->', block + '<!-- TOOLS:START -->', 1)
    if n != s:
        open(sm, 'w', encoding='utf-8').write(n); print('updated sitemap.xml')


def main():
    for L in sys.argv[1:] or LANGS:
        T = texts(L); pre = prerender(L, T)
        for ch in CHARTS:
            build(L, ch, T[ch], pre[ch])
    sitemap()


if __name__ == '__main__':
    main()
