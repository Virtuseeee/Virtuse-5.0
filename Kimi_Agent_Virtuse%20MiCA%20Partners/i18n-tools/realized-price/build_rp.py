#!/usr/bin/env python3
"""Build realized-price.html (Bitcoin price vs realized price; design v2) in all 10 languages.

usage: python3 build_rp.py [en de sk ...]       (texts: <lang>.json next to this file)

Data: data/realized-price.json, rebuilt daily by realized-build/build.mjs (GitHub Action
asset-returns.yml; CoinMetrics PriceUSD / CapMVRVCur). The tiles and the table of periods below
the realized price are rendered here from that file, so crawlers and no-JS readers see real
numbers; /realized-price.js then re-renders them from the live JSON (raw.githubusercontent
first, the local copy as fallback) and draws the chart. Strings the script needs are the "c_*"
keys, inlined as JSON. Also maintains the page's <url> blocks in sitemap.xml (markers RP:START/END).
Hub card on bitcoin-data.html: strings c_rp / c_rp_p in i18n-tools/bitcoin-data/<lang>.json.
"""
import datetime, html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(TOOLS, 'fee-index'))
import build_fee_index as F
sys.path.insert(0, TOOLS)
import cluster_links   # EN + SK links to the older tools, the glossary and a story
C, B, SITE, ORIGIN = F.C, F.B, F.SITE, F.ORIGIN
LANGS = ['en', 'de', 'sk', 'cs', 'pl', 'hu', 'uk', 'ru', 'fr', 'es']   # hreflang order as fee-index
# historical DCA calculator (seo-build page, own folder per language), as on bitcoin-data.html
DCA = {'en': '/bitcoin-dca-calculator/', 'de': '/de/bitcoin-dca-rechner/', 'sk': '/sk/bitcoin-dca-kalkulacka/', 'cs': '/cs/bitcoin-dca-kalkulacka/', 'pl': '/pl/bitcoin-kalkulator-dca/',
       'hu': '/hu/bitcoin-dca-kalkulator/', 'uk': '/uk/bitcoin-kalkuliator-dca/', 'ru': '/ru/bitcoin-kalkulyator-dca/', 'fr': '/fr/bitcoin-calculateur-dca/', 'es': '/es/bitcoin-calculadora-dca/'}
PAGE = 'realized-price.html'
JS_V = '2'
RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/realized-price.json'
DATA = json.load(open(os.path.join(SITE, 'data', 'realized-price.json')))
# Bitcoin orange for the price (brand), blue for the realized price (same pair as bitcoin-vs-gold's btc/silver)
COLORS = {'price': '#f7931a', 'realized': '#3987e5'}
MIN_DAYS, MERGE_GAP = 14, 30      # periods below the realized price: realized-price.js uses the same rule
esc = html.escape

CSS = '''<style>
.page-rp .buy-hero2 h1 .h1-grey{display:block}
.rp-asof{margin-top:22px;font-size:13px;color:var(--muted);text-align:center}
.rp-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:26px;text-align:left}
.rp-tiles .bd-v{font-size:28px}
.rp-tiles .bd-s{font-size:12px;color:var(--muted)}
.rp-ctrl{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin-bottom:14px}
.rp-ctrl .seg{margin:0}
.rp-key{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:13px;color:var(--text)}
.rp-key span{display:inline-flex;align-items:center;gap:7px}
.rp-key i{width:14px;height:3px;border-radius:2px;background:var(--c)}
.rp-key i.zone{height:10px;width:12px;border-radius:2px;background:rgba(57,135,229,.18)}
.rp-chartbox{position:relative;border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px 10px 8px}
.rp-chart{display:block;width:100%;height:380px}
.rp-chart .grid{stroke:rgba(255,255,255,.07);stroke-width:1}
.rp-chart .ax{fill:var(--muted);font:500 11px var(--mono)}
.rp-chart .ln{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.rp-chart .zone{fill:rgba(57,135,229,.14)}
.rp-chart .xh{stroke:rgba(255,255,255,.35);stroke-width:1;stroke-dasharray:3 3}
.rp-chart .dot{stroke:#141414;stroke-width:2}
.rp-tip{position:absolute;pointer-events:none;background:#1c1c1c;border:1px solid var(--line-strong);border-radius:10px;padding:8px 10px;font-size:12px;line-height:1.5;color:var(--text);min-width:170px;z-index:3;display:none}
.rp-tip b{display:block;font:600 11px var(--mono);color:var(--muted);margin-bottom:4px}
.rp-tip div{display:flex;justify-content:space-between;gap:14px}
.rp-tip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
.rp-note{font-size:12px;color:var(--muted);margin:14px 0 0;line-height:1.6;max-width:860px}
.rp-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--card);max-width:720px}
.rp-table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
.rp-table th,.rp-table td{padding:10px 14px;text-align:right;border-bottom:1px solid var(--line)}
.rp-table th:first-child,.rp-table td:first-child,.rp-table th:nth-child(2),.rp-table td:nth-child(2){text-align:left}
.rp-table thead th{font:600 12px var(--sans);color:var(--muted)}
.rp-table tbody tr:last-child td{border-bottom:0}
.rp-table tr.rp-now td{color:var(--text);font-weight:600}
.rp-method p{color:var(--muted);font-size:15px;line-height:1.65;max-width:860px;margin:0 0 12px}
.pos{color:#b8f0c8}.neg{color:#ffc4c4}
@media (max-width:900px){.rp-tiles{grid-template-columns:1fr 1fr}.rp-chart{height:300px}}
@media (max-width:600px){.rp-tiles .bd-v{font-size:22px}.rp-chart{height:250px}.rp-table{font-size:13px}.rp-table th,.rp-table td{padding:8px 9px}}
</style>
'''


def day(i):
    return (datetime.date.fromisoformat(DATA['start']) + datetime.timedelta(days=i)).isoformat()


def periods():
    """Runs of days with price < realized price; breaks <= MERGE_GAP days merged, runs < MIN_DAYS dropped,
    except a run still going on the last day."""
    P, R, runs = DATA['price'], DATA['realized'], []
    for i, (p, r) in enumerate(zip(P, R)):
        if p < r:
            if runs and i - runs[-1][1] <= MERGE_GAP:
                runs[-1][1] = i
            else:
                runs.append([i, i])
    last = len(P) - 1
    out = []
    for a, b in runs:
        if b - a + 1 < MIN_DAYS and b != last:
            continue
        out.append({'from': day(a), 'to': None if b == last else day(b), 'days': b - a + 1, 'low': min(P[i] / R[i] for i in range(a, b + 1))})
    return out


def share_below():
    return sum(p < r for p, r in zip(DATA['price'], DATA['realized'])) / len(DATA['price'])


def _num(v, L, d=0):
    s = '%.*f' % (d, abs(v))
    ip, _, fp = s.partition('.')
    if L == 'en':
        ip = format(int(ip), ',')
    elif L in ('de', 'es'):
        ip = format(int(ip), ',').replace(',', '.')
    else:
        g = ''
        while len(ip) > 3:
            g = ' ' + ip[-3:] + g
            ip = ip[:-3]
        ip += g
    return ('-' if v < 0 else '') + ip + ((('.' if L == 'en' else ',') + fp) if fp else '')


def money(v, L):
    return '$' + _num(v, L) if L == 'en' else _num(v, L) + ' $'


def pct(v, L, d=1):
    return _num(v * 100, L, d) + (' %' if L in C.PCT_SPACE else '%')


def date_str(iso, L):
    return F.date_str(iso, L)


def build(L):
    t = {k: v for k, v in json.load(open(os.path.join(TOOLS, 'bitcoin-data', L + '.json'))).items() if k.startswith('b_') or k == 'email'}
    t.update(json.load(open(os.path.join(HERE, L + '.json'))))
    loc = '/' if L == 'en' else '/%s/' % L
    page = loc + PAGE
    shell = os.path.join(SITE, PAGE if L == 'en' else os.path.join(L, PAGE))
    alts = [(x, ('/' if x == 'en' else '/%s/' % x) + PAGE) for x in LANGS] + [('x-default', '/' + PAGE)]
    faq = [(t['q%d' % i], t['a%d' % i]) for i in range(1, 10) if 'q%d' % i in t]
    ld = {'@context': 'https://schema.org', '@graph': F.org_ld() + [
        F.crumbs_ld([(t['crumb_home'], loc), (t['crumb_data'], loc + 'bitcoin-data.html'), (t['crumb_page'], page)]),
        {'@type': 'Dataset', 'name': t['ds_name'], 'description': t['ds_desc'], 'url': ORIGIN + page,
         'dateModified': DATA['asOf'], 'temporalCoverage': DATA['start'] + '/..',
         'variableMeasured': ['Bitcoin price (USD)', 'Bitcoin realized price (USD)', 'MVRV ratio'],
         'creator': {'@id': ORIGIN + '/#org'}, 'isAccessibleForFree': True, 'inLanguage': L,
         'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': RAW}]},
        F.faq_ld([(F.plain(q), F.plain(a)) for q, a in faq])]}
    out = F.head(L, t['title'], t['description'], page, alts, ld, og_alt=t['og_alt'], title_max=60)
    out = out.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com", 1)
    out = out.replace('</head>', CSS + '</head>', 1)
    # languages without this page: the language menu goes to their Bitcoin Data hub
    nav, foot = F.chrome(L, lambda x: ('/' if x == 'en' else '/%s/' % x) + (PAGE if x in LANGS else 'bitcoin-data.html'), comma=False)
    nav = nav.replace('<div class="nav-group current" id="ng-services">', '<div class="nav-group" id="ng-services">')
    nav = nav.replace('<div class="nav-group" id="ng-learn">', '<div class="nav-group current" id="ng-learn">')
    nav = re.sub(r'(<a href="%sbitcoin-data\.html")' % re.escape(loc), r'\1 aria-current="page"', nav, count=1)

    def page_url(p):
        return loc + p if L == 'en' or os.path.exists(os.path.join(SITE, L, p)) else '/' + p
    dca = DCA[L]
    faq_html = '\n    '.join('<details%s><summary>%s</summary><p>%s</p></details>' % (' open' if i == 0 else '', esc(q, False), a) for i, (q, a) in enumerate(faq))
    rel = [(page_url('ma-200w.html'), 'rel_wma'), (page_url('rainbow-chart.html'), 'rel_rainbow'), (page_url('bitcoin-data.html'), 'rel_data'),
           (page_url('btc-monthly-returns.html'), 'rel_monthly'), (dca, 'rel_dca'), (page_url('buy-bitcoin.html'), 'rel_buy')]
    rcards = ''.join('<a class="gcard" href="%s"><b>%s</b><span>%s</span></a>' % (u, t[x + '_t'], t[x + '_p']) for u, x in rel)

    # static numbers from the build (the script replaces them with the live file)
    p, r = DATA['price'][-1], DATA['realized'][-1]
    gap = p / r - 1
    tiles = ''.join('<div class="bd-m" data-k="%s"><span class="bd-l">%s</span><b class="bd-v">%s</b><span class="bd-s">%s</span></div>' % x for x in (
        ('price', t['c_t_price'], money(p, L), 'USD'),
        ('realized', t['c_t_realized'], money(r, L), 'USD'),
        ('mvrv', t['c_t_mvrv'], _num(p / r, L, 2), t['c_t_mvrv_sub']),
        ('gap', t['c_t_gap'], '<span class="%s">%s%s</span>' % ('pos' if gap >= 0 else 'neg', '+' if gap >= 0 else '−', pct(abs(gap), L)), t['c_above'] if gap >= 0 else t['c_below'])))
    rows = ''
    for x in reversed(periods()):
        rows += '<tr%s><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
            ' class="rp-now"' if x['to'] is None else '', date_str(x['from'], L), t['c_ongoing'] if x['to'] is None else date_str(x['to'], L),
            _num(x['days'], L), _num(x['low'], L, 2))
    table = '<thead><tr><th>%s</th><th>%s</th><th>%s</th><th>%s</th></tr></thead><tbody id="rpRows">%s</tbody>' % (
        t['c_col_from'], t['c_col_to'], t['c_col_days'], t['c_col_low'], rows)

    strings = {k: v for k, v in t.items() if k.startswith('c_')}
    strings['below_lead'] = t['below_lead']
    cfg = {'raw': RAW, 'local': '/data/realized-price.json', 'lang': L, 'locale': B.LOCALE.get(L, 'en-US'), 'pctSpace': L in C.PCT_SPACE,
           'colors': COLORS, 'minDays': MIN_DAYS, 'mergeGap': MERGE_GAP, 'asOf': DATA['asOf']}

    out += '''<body class="page-buy page-data page-rp no-split">
{nav}

<main class="wrap bd-v3 bd-acc-orange" id="top">

  <!-- 1. HERO + latest values -->
  <div class="buy-hero2 pf-hero">
    <div class="eyebrow"><i></i>{eyebrow}</div>
    <h1>{h1} <span class="h1-grey">{h1g}</span></h1>
    <p class="sp-lead">{lead}</p>
    <div class="rp-tiles">{tiles}</div>
    <p class="rp-asof"><span id="rpAsOf">{asof}</span> · CoinMetrics</p>
  </div>
  <noscript><p class="pf-noscript">{noscript}</p></noscript>

  <!-- 2. CHART -->
  <section id="chart">
    <div class="sec-head one"><div class="sec-copy"><h2>{ch2a} <span>{ch2b}</span></h2></div></div>
    <div class="rp-ctrl"><span class="seg" role="group" id="rpRange"><button type="button" class="seg-btn" data-r="1">{r1}</button><button type="button" class="seg-btn on" data-r="4">{r4}</button><button type="button" class="seg-btn" data-r="0">{rall}</button></span>
      <div class="rp-key"><span><i style="--c:{cp}"></i>{sp}</span><span><i style="--c:{cr}"></i>{sr}</span><span><i class="zone"></i>{szone}</span></div></div>
    <div class="rp-chartbox"><svg class="rp-chart" id="rpChart" role="img" aria-label="{aria}"></svg><div class="rp-tip" id="rpTip"></div></div>
    <p class="rp-note">{cnote}</p>
  </section>

  <!-- 3. PERIODS BELOW THE REALIZED PRICE -->
  <section id="below">
    <div class="sec-head one"><div class="sec-copy"><h2>{bh2a} <span>{bh2b}</span></h2></div></div>
    <p class="sp-lead" style="margin:-20px 0 22px" id="rpBelowLead">{blead}</p>
    <div class="rp-wrap"><table class="rp-table">{table}</table></div>
    <p class="rp-note">{bnote}</p>
  </section>

  <!-- 4. FAQ -->
  <section id="faq" class="qa">
    <div class="sec-head one"><div class="sec-copy"><h2>{qh2a} <span>{qh2b}</span></h2></div></div>
    {faq}
  </section>

  <!-- 5. METHODOLOGY -->
  <section id="methodology" class="rp-method">
    <div class="sec-head one"><div class="sec-copy"><h2>{mh2a} <span>{mh2b}</span></h2></div></div>
    <p>{m1}</p>
    <p>{m2}</p>
    <p>{m3}</p>
    <p class="bd-links"><a href="{wma_url}">{m_link_wma} →</a> · <a href="{data_url}">{m_link_data} →</a></p>{more}
  </section>

  <!-- 6. BRIEF -->
  {brief}

  <!-- 7. RELATED -->
  <section id="related">
    <div class="sec-head one"><div class="sec-copy"><h2>{relh2a} <span>{relh2b}</span></h2></div></div>
    <div class="gcards">{rcards}</div>
    <p class="tx-fine fi-disc">{disclaimer}</p>
  </section>

  {foot}
</main>

<script type="application/json" id="rp-i18n">{i18n}</script>
<script type="application/json" id="rp-cfg">{cfg}</script>
'''.format(nav=nav, eyebrow=t['eyebrow'], h1=t['h1'], h1g=t['h1_grey'], lead=t['lead'], tiles=tiles,
           asof=t['c_asof'].replace('{d}', date_str(DATA['asOf'], L)), noscript=t['noscript'],
           ch2a=t['chart_h2_a'], ch2b=t['chart_h2_b'], r1=t['c_r_1y'], r4=t['c_r_4y'], rall=t['c_r_all'],
           cp=COLORS['price'], sp=t['c_s_price'], cr=COLORS['realized'], sr=t['c_s_realized'], szone=t['below_h2_a'].rstrip('.'),
           aria=esc(t['c_chart_aria']), cnote=t['chart_note'],
           bh2a=t['below_h2_a'], bh2b=t['below_h2_b'], blead=t['below_lead'].replace('{p}', pct(share_below(), L, 0)), table=table, bnote=t['below_note'],
           qh2a=t['faq_h2_a'], qh2b=t['faq_h2_b'], faq=faq_html,
           mh2a=t['method_h2_a'], mh2b=t['method_h2_b'], m1=t['method_p1'], m2=t['method_p2'], m3=t['method_p3'],
           wma_url=page_url('ma-200w.html'), m_link_wma=t['method_link_wma'], data_url=page_url('bitcoin-data.html'), m_link_data=t['method_link_data'], more=cluster_links.line(L, PAGE),
           brief=F.brief_card(L, t, 'rp_brief'), relh2a=t['rel_h2_a'], relh2b=t['rel_h2_b'], rcards=rcards, disclaimer=t['disclaimer'], foot=foot,
           i18n=json.dumps(strings, ensure_ascii=False).replace('</', '<\\/'), cfg=json.dumps(cfg).replace('</', '<\\/'))
    sc = C.scripts('/')
    out += sc.replace('<script src="/site-v2.js', '<script src="/data-freshness.js?v=2" defer></script>\n<script src="/realized-price.js?v=%s" defer></script>\n<script src="/site-v2.js' % JS_V, 1)
    F.check_text(out, L)
    open(shell, 'w').write(C.finalize(out, shell))
    print('%-34s %6d bytes' % (page, len(out)))


def sitemap():
    """One <url> per language with the hreflang alternates, inside its own markers (before TOOLS)."""
    sys.path.insert(0, os.path.join(os.path.dirname(SITE), 'seo-ops'))
    from sitemap_lastmod import lastmod_for
    sm = os.path.join(SITE, 'sitemap.xml'); s = open(sm, encoding='utf-8').read()
    today = datetime.date.today().isoformat()
    url = lambda l: ORIGIN + ('/' if l == 'en' else '/%s/' % l) + PAGE
    old = re.search(r'<!-- RP:START -->.*?<!-- RP:END -->\n', s, re.S)
    prev = dict(re.findall(r'<loc>([^<]+)</loc>\n    <lastmod>([^<]+)</lastmod>', old.group(0))) if old else {}
    alts = ''.join('\n    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>' % (l, url(l)) for l in LANGS)
    alts += '\n    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>' % url('en')
    rows = ['<!-- RP:START -->']
    for l in LANGS:
        u = url(l)
        rows.append('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.6</priority>%s\n  </url>' % (
            u, lastmod_for(PAGE if l == 'en' else '%s/%s' % (l, PAGE)) or prev.get(u, today), alts))
    rows.append('<!-- RP:END -->\n')
    block = '\n'.join(rows)
    n = s[:old.start()] + block + s[old.end():] if old else s.replace('<!-- TOOLS:START -->', block + '<!-- TOOLS:START -->', 1)
    if n != s:
        open(sm, 'w', encoding='utf-8').write(n); print('updated sitemap.xml')


def main():
    for L in sys.argv[1:] or LANGS:
        build(L)
    sitemap()


if __name__ == '__main__':
    main()
