#!/usr/bin/env python3
"""Build bitcoin-data.html (live dashboard, design v2) for one or more languages.

usage: python3 build_bitcoin_data.py en [sk cs ...]   (texts: <lang>.json next to this file)
Live values are filled by btc-data.js (mempool.space + CoinGecko, asset-returns.json for the
macro teaser, bitcoin-vs-commodities.json for the gold teaser); the page only carries labels, empty slots and the strings the script needs.
"""
import html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import v2common as C

AR_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/asset-returns.json'
GOLD_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/bitcoin-vs-commodities.json'
SKEL = '<span class="sk" aria-hidden="true"></span>'
CSS_VERSION, JS_VERSION = C.csp_tight.speed.SITE_CSS_V, C.csp_tight.speed.SITE_JS_V   # one sitewide cache-buster (i18n-tools/speed.py)
# accent per chart/tool page (Services colours); each sub-page carries the same accent (legacy/build_legacy.py PAGE_ACC)
CHART_ACC = {'btc-monthly-returns.html': 'teal', 'asset-returns.html': 'purple', 'bitcoin-vs-gold.html': 'yellow', 'trading-volume.html': 'blue',
             'fear-greed.html': 'pink', 'rainbow-chart.html': 'indigo', 'ma-200w.html': 'green', 'root-cycles.html': 'orange',
             'btc-dominance.html': 'blue', 'retirement-calculator.html': 'teal', 'realized-price.html': 'orange',
             'funds-vs-bitcoin.html': 'orange', 'fondy-vs-bitcoin.html': 'orange'}


def build(L):
    T = json.load(open(os.path.join(HERE, L + '.json')))
    t = lambda k: T[k]
    page_path, home_path, root = C.paths(L, 'bitcoin-data.html')
    old, home = open(page_path).read(), open(home_path).read()
    head = C.head(L, old, home, root, CSS_VERSION)
    head = head.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com", 1)
    # bitcoin-only sources on this page: mempool.space + CoinGecko (Binance not allowed)
    head = head.replace(' https://api.binance.com', '')
    nav, foot = C.chrome(home, 'bitcoin-data.html')
    # this page lives under Learn, not Services
    nav = nav.replace('<div class="nav-group current" id="ng-services">', '<div class="nav-group" id="ng-services">')
    nav = nav.replace('<div class="nav-group" id="ng-learn">', '<div class="nav-group current" id="ng-learn">')
    cur = 'USD' if L == 'en' else 'EUR'
    fees = '/bitcoin-fee-index/' if L == 'en' else '/%s/%s/' % (L, C.B.GUIDES[L][1])
    i18n = {k: T[k] for k in ('updated', 'fees_equal', 'stale', 'unavailable', 'retry', 'n_block_ago', 'n_unknown', 's_halving_sub',
                              'p_chart', 'p_sats', 'p_sats_eur', 'u_s', 'u_min', 'u_h', 'u_days', 'u_years')}
    i18n.update(locale=C.B.LOCALE.get(L, 'en-US'), pct=' %' if L in C.PCT_SPACE else '%', cur=cur, raw=AR_RAW, local=root + 'data/asset-returns.json', goldRaw=GOLD_RAW, goldLocal=root + 'data/bitcoin-vs-commodities.json', g_oz=T['g_oz'])
    i18n = {k: (v if not isinstance(v, str) else html.unescape(v)) for k, v in i18n.items()}  # the script sets textContent

    def card(key, label, sub='', cls=''):
        return '<div class="bd-m %s" data-k="%s"><span class="bd-l">%s</span><b class="bd-v">%s</b>%s</div>' % (
            cls, key, label, SKEL, ('<span class="bd-s" data-s="%s">%s</span>' % (key, sub)) if sub is not None else '')

    def links(label, items):
        return '<p class="bd-links"><span>%s</span> %s</p>' % (label, ' · '.join('<a href="%s">%s</a>' % (h, n) for h, n in items))

    def src(group, names):
        return '<p class="bd-src" data-g="%s"><i class="bd-dot"></i><span class="bd-time"></span> · %s %s <button type="button" class="bd-retry" hidden>%s</button></p>' % (
            group, t('sources'), names, t('retry'))

    mp = '<a href="https://mempool.space" target="_blank" rel="noopener noreferrer">mempool.space</a>'
    cg = '<a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a>'

    keys = '''<div class="bd-panel"><div class="bd-keys" data-g="price net">
      <div class="bd-m bd-key bd-price bd-acc-orange" data-k="price"><span class="bd-l">{k_price}
        <span class="bd-cur" role="group" aria-label="USD / EUR"><button type="button" data-cur="USD">USD</button><button type="button" data-cur="EUR">EUR</button></span></span>
        <b class="bd-v">{sk}</b><span class="bd-s"><em class="bd-chg" data-k="chg"></em> {k_24h}</span></div>
      {height}{fee}{hash}
    </div></div>'''.format(k_price=t('k_price'), sk=SKEL, k_24h=t('k_24h'),
                     height=card('height', t('k_height'), t('k_height_sub'), 'bd-key bd-acc-blue'),
                     fee=card('fee', t('k_fee'), t('k_fee_sub'), 'bd-key bd-acc-blue'),
                     hash=card('hash', t('k_hash'), t('k_hash_sub'), 'bd-key bd-acc-blue'))

    market = '''<div class="bd-grid bd-market">
      <div class="bd-card bd-chartcard">
        <div class="bd-chead"><span class="bd-l" id="bdChartLbl">{chart}</span><span class="seg bd-range" role="group"><button type="button" class="seg-btn" data-days="30">{p30}</button><button type="button" class="seg-btn on" data-days="90">{p90}</button></span></div>
        <svg class="bd-spark" id="bdSpark" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true"><path id="bdArea" fill="url(#bdFill)"/><path id="bdLine" fill="none" stroke="#f7931a" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><defs><linearGradient id="bdFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7931a" stop-opacity=".28"/><stop offset="1" stop-color="#f7931a" stop-opacity="0"/></linearGradient></defs></svg>
        <div class="bd-axis"><span id="bdMin"></span><span id="bdMax"></span></div>
      </div>
      <div class="bd-stack">{mcap}{sats}</div>
    </div>
    {src}
    {links}'''.format(chart=t('p_chart').replace('{n}', '90'), p30=t('p_30'), p90=t('p_90'),
                      mcap=card('mcap', t('p_mcap'), t('p_mcap_sub')), sats=card('sats', t('p_sats_eur' if cur == 'EUR' else 'p_sats'), None),
                      src=src('price', mp + ' · ' + cg),
                      links=links(t('p_links'), [('btc-monthly-returns.html', t('c_monthly')), ('trading-volume.html', t('c_volume')), ('fear-greed.html', t('c_fear'))]))

    net = '''<div class="bd-grid bd-net">
      {diff}
      <div class="bd-card bd-adj"><span class="bd-l">{n_adj}</span><b class="bd-v" data-k="adj">{sk}</b>
        <div class="bd-bar"><i data-k="adjbar"></i></div>
        <dl><div><dt>{n_adj_progress}</dt><dd data-k="adjpct">{sk}</dd></div><div><dt>{n_adj_left}</dt><dd data-k="adjleft">{sk}</dd></div><div><dt>{n_adj_date}</dt><dd data-k="adjdate">{sk}</dd></div></dl></div>
      <div class="bd-card bd-block"><span class="bd-l">{n_block}</span><b class="bd-v" data-k="bheight">{sk}</b><span class="bd-s" data-k="bago"></span>
        <dl><div><dt>{n_block_tx}</dt><dd data-k="btx">{sk}</dd></div><div><dt>{n_block_size}</dt><dd data-k="bsize">{sk}</dd></div><div><dt>{n_block_miner}</dt><dd data-k="bminer">{sk}</dd></div></dl></div>
      <div class="bd-card bd-fees"><span class="bd-l">{n_fees}</span>
        <p class="bd-feeseq" data-k="feeseq" hidden></p>
        <dl><div><dt>{n_fee_fast}</dt><dd data-k="ffast">{sk}</dd></div><div><dt>{n_fee_30}</dt><dd data-k="f30">{sk}</dd></div><div><dt>{n_fee_60}</dt><dd data-k="f60">{sk}</dd></div><div><dt>{n_fee_min}</dt><dd data-k="fmin">{sk}</dd></div></dl></div>
    </div>
    {src}
    {links}'''.format(diff=card('diff', t('n_diff'), t('n_diff_sub'), 'bd-card'), n_adj=t('n_adj'), sk=SKEL, n_adj_progress=t('n_adj_progress'),
                      n_adj_left=t('n_adj_left'), n_adj_date=t('n_adj_date'), n_block=t('n_block'), n_block_tx=t('n_block_tx'),
                      n_block_size=t('n_block_size'), n_block_miner=t('n_block_miner'), n_fees=t('n_fees'), n_fee_fast=t('n_fee_fast'),
                      n_fee_30=t('n_fee_30'), n_fee_60=t('n_fee_60'), n_fee_min=t('n_fee_min'), src=src('net', mp),
                      links=links(t('n_links'), [('mining.html', t('n_link_mining')), (fees, t('n_link_fees'))]))

    supply = '''<div class="bd-grid bd-supply">
      <div class="bd-card"><span class="bd-l">{s_supply}</span><b class="bd-v" data-k="supply">{sk}</b><span class="bd-s">{s_supply_sub}</span>
        <div class="bd-bar"><i data-k="supbar"></i></div><span class="bd-s"><b data-k="suppct"></b> {s_issued}</span></div>
      <div class="bd-card"><span class="bd-l">{s_halving}</span><b class="bd-v" data-k="halving">{sk}</b><span class="bd-s" data-k="halvsub"></span></div>
    </div>
    {src}
    {links}'''.format(s_supply=t('s_supply'), sk=SKEL, s_supply_sub=t('s_supply_sub'), s_issued=t('s_issued'), s_halving=t('s_halving'),
                      src=src('supply', mp),
                      links=links(t('s_links'), [('rainbow-chart.html', t('c_rainbow')), ('ma-200w.html', t('c_wma')), ('root-cycles.html', t('c_root'))]))

    macro = '''<div class="bd-macro" data-g="macro">
      {tiles}
    </div>
    <p class="bd-note">{note}</p>
    <a class="hp-cta" href="asset-returns.html">{cta} <span aria-hidden="true">→</span></a>'''.format(
        tiles=''.join('<div class="bd-m" data-k="ytd-%s"><span class="bd-l">%s</span><b class="bd-v">%s</b></div>' % (tk, t(k), SKEL)
                      for tk, k in (('BTC', 'm_btc'), ('GLD', 'm_gold'), ('SPY', 'm_spx'), ('BND', 'm_bonds'))),
        note=t('m_note'), cta=t('m_cta'))

    gold = '''<div class="bd-macro bd-gold" data-g="gold">
      {tiles}
    </div>
    <p class="bd-note">{note}</p>
    <a class="hp-cta" href="bitcoin-vs-gold.html">{cta} <span aria-hidden="true">→</span></a>'''.format(
        tiles=''.join('<div class="bd-m" data-k="%s"><span class="bd-l">%s</span><b class="bd-v">%s</b><span class="bd-s">%s</span></div>' % (k, t(lab), SKEL, sub)
                      for k, lab, sub in (('g-ytd', 'g_ytd', t('g_sub')), ('g-1y', 'g_1y', t('g_sub')), ('g-ratio', 'g_ratio', 'GC=F'))),
        note=t('g_note'), cta=t('g_cta'))

    charts = [('btc-monthly-returns.html', 'c_monthly'), ('asset-returns.html', 'c_assets'), ('bitcoin-vs-gold.html', 'c_gold'), ('trading-volume.html', 'c_volume'), ('fear-greed.html', 'c_fear'),
              ('rainbow-chart.html', 'c_rainbow'), ('ma-200w.html', 'c_wma'), ('root-cycles.html', 'c_root'), ('btc-dominance.html', 'c_dom')]
    # Funds vs Bitcoin exists only in EN and SK (i18n-tools/funds-vs-bitcoin), so the card is added only there, after Bitcoin vs gold
    FVB = {'en': 'funds-vs-bitcoin.html', 'sk': 'fondy-vs-bitcoin.html'}
    if L in FVB:
        charts.insert(3, (FVB[L], 'c_fvb'))
    # Realized price exists only in EN and SK (i18n-tools/realized-price), card right after the 200-week MA
    if L in ('en', 'sk'):
        charts.insert(charts.index(('ma-200w.html', 'c_wma')) + 1, ('realized-price.html', 'c_rp'))
    grid = ''.join('<a class="bd-chart bd-acc-%s" href="%s"><em>%s</em><b>%s</b><span>%s</span><i aria-hidden="true">%s</i></a>' % (
        CHART_ACC[h], h, t('c_data'), t(k), t(k + '_p'), C.ARROW) for h, k in charts)
    # historical DCA calculator (seo-build page, own folder per language)
    DCA = {'en': '/bitcoin-dca-calculator/', 'de': '/de/bitcoin-dca-rechner/', 'sk': '/sk/bitcoin-dca-kalkulacka/', 'cs': '/cs/bitcoin-dca-kalkulacka/', 'pl': '/pl/bitcoin-kalkulator-dca/',
           'hu': '/hu/bitcoin-dca-kalkulator/', 'uk': '/uk/bitcoin-kalkuliator-dca/', 'ru': '/ru/bitcoin-kalkulyator-dca/', 'fr': '/fr/bitcoin-calculateur-dca/', 'es': '/es/bitcoin-calculadora-dca/'}
    grid += '<a class="bd-chart bd-tool bd-acc-green" href="%s"><em>%s</em><b>%s</b><span>%s</span><i aria-hidden="true">%s</i></a>' % (
        DCA[L], t('c_tool'), html.escape(t('c_dca'), quote=False), html.escape(t('c_dca_p'), quote=False), C.ARROW)
    # Stacking Strategist: the forward-looking plan next to the historical DCA calculator
    grid += '<a class="bd-chart bd-tool bd-acc-green" href="stacking.html"><em>%s</em><b>%s</b><span>%s</span><i aria-hidden="true">%s</i></a>' % (
        t('c_tool'), html.escape(t('c_stack'), quote=False), html.escape(t('c_stack_p'), quote=False), C.ARROW)
    grid += '<a class="bd-chart bd-tool bd-acc-%s" href="retirement-calculator.html"><em>%s</em><b>%s</b><span>%s</span><i aria-hidden="true">%s</i></a>' % (
        CHART_ACC['retirement-calculator.html'], t('c_tool'), t('c_retire'), t('c_retire_p'), C.ARROW)

    body = '''<body class="page-buy page-data no-split">
{nav}

<main class="wrap bd-v3" id="top">

  <!-- 1. HERO + key metrics -->
  <div class="buy-hero2">
    <div class="eyebrow"><i></i>{eyebrow}</div>
    <h1>{h1} <span class="h1-grey">{h1g}</span></h1>
    <p class="sp-lead">{lead}</p>
    {keys}
    <p class="bd-src bd-src-top" data-g="price net"><i class="bd-dot"></i><span class="bd-time">{loading}</span> · {sources} {mp} · {cg}</p>
  </div>

  <section id="market" class="bd-acc-orange">
    <div class="sec-head one"><div class="sec-copy"><h2>{ph2a} <span>{ph2b}</span></h2></div></div>
    {market}
  </section>

  <section id="network" class="bd-acc-blue">
    <div class="sec-head one"><div class="sec-copy"><h2>{nh2a} <span>{nh2b}</span></h2></div></div>
    {net}
  </section>

  <section id="supply" class="bd-acc-yellow">
    <div class="sec-head one"><div class="sec-copy"><h2>{sh2a} <span>{sh2b}</span></h2></div></div>
    {supply}
  </section>

  <section id="macro" class="bd-acc-purple">
    <div class="sec-head one"><div class="sec-copy"><h2>{mh2a} <span>{mh2b}</span></h2></div></div>
    {macro}
  </section>

  <section id="gold" class="bd-acc-yellow">
    <div class="sec-head one"><div class="sec-copy"><h2>{gh2a} <span>{gh2b}</span></h2></div></div>
    {gold}
  </section>

  <section id="charts">
    <div class="sec-head one"><div class="sec-copy"><h2>{ch2a} <span>{ch2b}</span></h2></div></div>
    <div class="bd-charts">{grid}</div>
  </section>

  {brief}
  <p class="bd-disclaimer">{disclaimer}</p>

  {foot}
</main>
<script type="application/json" id="bdI18n">{i18n}</script>
<script src="{root}data-freshness.js?v=1" defer></script>
<script src="{root}btc-data.js?v=6" defer></script>
'''.format(nav=nav, eyebrow=t('eyebrow'), h1=t('h1'), h1g=t('h1_grey'), lead=t('lead'), keys=keys, loading=t('loading'), sources=t('sources'),
           mp=mp, cg=cg, ph2a=t('p_h2_a'), ph2b=t('p_h2_b'), market=market, nh2a=t('n_h2_a'), nh2b=t('n_h2_b'), net=net,
           sh2a=t('s_h2_a'), sh2b=t('s_h2_b'), supply=supply, mh2a=t('m_h2_a'), mh2b=t('m_h2_b'), macro=macro, gh2a=t('g_h2_a'), gh2b=t('g_h2_b'), gold=gold,
           ch2a=t('c_h2_a'), ch2b=t('c_h2_b'), grid=grid, brief=re.sub(r'\s*<div class="btc-spark" id="btcSpark" hidden>.*?</svg>\s*</div>', '', C.brief(L, t, root, 'data_brief'), flags=re.S), disclaimer=t('disclaimer'),
           foot=foot, i18n=json.dumps(i18n, ensure_ascii=False).replace('</', '<\\/'), root=root)
    out = C.fix_links(L, head + body + C.scripts(root, JS_VERSION))
    open(page_path, 'w').write(C.finalize(out, page_path))
    print('%s: %d bytes' % (L, len(out)))


if __name__ == '__main__':
    for L in sys.argv[1:]:
        build(L)
