#!/usr/bin/env python3
"""Build the hub region of bitcoin-data.html (live dashboard with a left category menu) for one or more languages.

usage: python3 build_bitcoin_data.py en [sk cs ...]   (texts: <lang>.json next to this file)

Since the hub layout (Wave 0, Dec 2026) this builder writes only what sits between <!-- BD-HUB:START --> and
<!-- BD-HUB:END -->, the bd-hub.css / bd-hub.js tags and the #bdI18n strings. Head, nav, Brief, related cards and
footer stay as committed: they have drifted from v2common (hand edits, other builders), so a full rebuild would
revert them. The treasury table (Institutions section) is generated from the tr_* texts for the languages in TR.

Live values are filled by btc-data.js (mempool.space + CoinGecko, asset-returns.json for the year-to-date card,
bitcoin-vs-commodities.json for the gold cards); the page only carries labels, empty slots and the strings the script needs.
Every block with numbers carries its source and the date of its data (data-asof, filled from the file's "source" and "asOf").

UX/UI round (handover 9 Dec 2026): the builder also
- writes the treasury table (Institutions) for the languages in TR, texts tr_* in <lang>.json (btc-treasuries.js reads them);
- rewrites the Brief section: no latest-issue card (it went stale next to live prices) and no second "Get the Brief" block,
  only a text link to the language's Brief page (Slovak: /sk/news.html; else the link the page's own nav uses);
- adds a "Back to Bitcoin Data" link (key "back", markers BD-BACK) at the top of every chart page the hub links to.
  Chart pages come from other builders (btc-charts, realized-price, bitcoin-vs-gold, legacy pages ...): run this builder
  again after rebuilding one of them, so the link comes back.
"""
import html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import v2common as C

AR_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/asset-returns.json'
GOLD_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/bitcoin-vs-commodities.json'
SKEL = '<span class="sk" aria-hidden="true"></span>'
HUB_V = '4'   # cache-buster of bd-hub.css / bd-hub.js (page-only files, not part of the sitewide ?v=)
DATA_V = '8'  # btc-data.js
TR_V = '3'    # btc-treasuries.js
START, END = '<!-- BD-HUB:START -->', '<!-- BD-HUB:END -->'
MAIN = '<main class="wrap bd-v3 bd-hub" id="top">'
# Funds vs Bitcoin and Realized price exist only in EN and SK
FVB = {'en': 'funds-vs-bitcoin.html', 'sk': 'fondy-vs-bitcoin.html'}
RP = ('en', 'sk', 'cs', 'de', 'pl', 'hu', 'fr', 'es', 'uk', 'ru')   # realized-price.html exists in all languages (PR #271)
BC = ('en', 'sk', 'cs', 'de', 'pl', 'hu', 'fr', 'es', 'uk', 'ru')      # pages built by i18n-tools/btc-charts/build_charts.py
TR = ('en', 'sk', 'cs', 'de')   # treasury table (Institutions), texts tr_* in <lang>.json
# historical DCA calculator (seo-build page, own folder per language)
DCA = {'en': '/bitcoin-dca-calculator/', 'de': '/de/bitcoin-dca-rechner/', 'sk': '/sk/bitcoin-dca-kalkulacka/', 'cs': '/cs/bitcoin-dca-kalkulacka/', 'pl': '/pl/bitcoin-kalkulator-dca/',
       'hu': '/hu/bitcoin-dca-kalkulator/', 'uk': '/uk/bitcoin-kalkuliator-dca/', 'ru': '/ru/bitcoin-kalkulyator-dca/', 'fr': '/fr/bitcoin-calculateur-dca/', 'es': '/es/bitcoin-calculadora-dca/'}
ICON_SEARCH = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
ICON_GRID = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="6" height="6" rx="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/></svg>'
CHART_SVG = ('<svg class="bd-spark" id="bdSpark" viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path id="bdArea" fill="url(#bdFill)"/>'
             '<path id="bdLine" fill="none" stroke="#f7931a" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><defs><linearGradient id="bdFill" x1="0" y1="0" x2="0" y2="1">'
             '<stop offset="0" stop-color="#f7931a" stop-opacity=".28"/><stop offset="1" stop-color="#f7931a" stop-opacity="0"/></linearGradient></defs></svg>')


def big_words(T):
    """Large-number words for btc-treasuries.js (tr_big in <lang>.json), else None (the script's compact English form)."""
    return T.get('tr_big')


def treasuries(L, T, root):
    """Institutions: public companies holding Bitcoin (btc-treasuries.js fills the table from data/btc-treasuries.json)."""
    e = lambda k: html.escape(html.unescape(T[k]))
    cfg = {k: html.unescape(T[k]) for k in ('tr_meta', 'tr_more_all', 'tr_more_top', 'tr_none', 'tr_err')}
    cfg.update(locale=C.B.LOCALE.get(L, 'en-US'), pct='\u00a0%' if L in C.PCT_SPACE else '%', local=root + 'data/btc-treasuries.json',
               big=big_words(T), src_one=html.unescape(T['src_one']), sources=html.unescape(T['sources']))
    cols = T['tr_cols']
    head = ''.join('<th scope="col"%s>%s</th>' % (' class="tr-num"' if i >= 4 else '', html.escape(html.unescape(c))) for i, c in enumerate(cols))
    return ('<div class="tr-wrap" id="treasuries" data-i18n="%s">\n'
            '      <h3 class="tr-title">%s</h3>\n'
            '      <p class="tr-meta">%s</p>\n'
            '      <label class="tr-search-label">%s <input class="tr-search" type="search" placeholder="%s" autocomplete="off"></label>\n'
            '      <div class="tr-scroll" tabindex="0" role="region" aria-label="%s">\n'
            '        <table class="tr-table">\n'
            '          <thead><tr>%s</tr></thead>\n'
            '          <tbody></tbody>\n'
            '        </table>\n'
            '      </div>\n'
            '      <button class="tr-more" type="button" hidden>%s</button>\n'
            '      <p class="bd-note">%s</p>\n'
            '    </div>') % (html.escape(json.dumps(cfg, ensure_ascii=False)), e('tr_title'), e('tr_loading'), e('tr_search'), e('tr_ph'),
                            e('tr_title'), head, html.escape(html.unescape(T['tr_more_all'].replace('{n} ', ''))), e('tr_note'))


def brief_section(L, out):
    """Brief section of the hub: drop the second subscribe block and the latest-issue card; a text link to the Brief page instead."""
    out = re.sub(r'\n?[ \t]*<!-- brief-d-cta:start -->.*?<!-- brief-d-cta:end -->', '', out, flags=re.S)
    if 'class="brief-link"' in out:
        return out
    nav = re.search(r'id="nd-learn"><a href="([^"?]+)', out).group(1)
    href = 'news.html' if L == 'sk' else nav   # Slovak Brief lives at /sk/news.html; the others use the page nav's own link
    foot = re.search(r'<p class="footer-bottom-brief">(.*?)\s*<a ', out, re.S).group(1)
    text = re.sub(r'\s*&mdash;\s*|\s*\u2014\s*', ', ', foot).strip().rstrip('.')
    link = '<a class="brief-link" href="%s">%s <span aria-hidden="true">→</span></a>' % (href, text)
    out, n = re.subn(r'<a class="issue" id="briefIssue".*?</a>', link, out, count=1, flags=re.S)
    assert n == 1, L + ': latest-issue card not found'
    return out


# accent of each old-template data page (build_legacy.py imports it for the page's <main> class)
CHART_ACC = {'btc-monthly-returns.html': 'teal', 'asset-returns.html': 'purple', 'bitcoin-vs-gold.html': 'yellow', 'trading-volume.html': 'blue',
             'fear-greed.html': 'pink', 'rainbow-chart.html': 'indigo', 'ma-200w.html': 'green', 'root-cycles.html': 'orange',
             'btc-dominance.html': 'blue', 'retirement-calculator.html': 'teal', 'realized-price.html': 'orange',
             'funds-vs-bitcoin.html': 'orange', 'fondy-vs-bitcoin.html': 'orange'}

BACK_A, BACK_B = '<!-- BD-BACK:START -->', '<!-- BD-BACK:END -->'


def backlinks(L, T, hrefs):
    """'Back to Bitcoin Data' at the top of each chart, calculator and fee-index page of the hub, right after <main>
    (44px tall link: tap target on phones; the 8px margin keeps the text where the old 20px margin put it).
    hrefs are as the hub links them: a page next to the hub ('rsi.html') or a root path ('/sk/bitcoin-index-poplatkov/')."""
    hub = C.paths(L, 'bitcoin-data.html')[0]
    site = os.path.dirname(C.paths('en', 'bitcoin-data.html')[0])
    n = 0
    for h in hrefs:
        if h.startswith('/'):
            f = os.path.join(site, h.lstrip('/'), 'index.html') if h.endswith('/') else os.path.join(site, h.lstrip('/'))
        elif '/' in h or not h.endswith('.html'):
            continue
        else:
            f = os.path.join(os.path.dirname(hub), h)
        if not os.path.exists(f):
            continue
        rel = os.path.relpath(hub, os.path.dirname(f))
        block = BACK_A + '<p class="bd-back" style="margin:8px 0 0;font-size:14px;line-height:1.4"><a href="%s" style="display:inline-flex;align-items:center;min-height:44px;color:var(--muted);text-decoration:none">\u2190 %s</a></p>' % (rel, T['back']) + BACK_B
        s = open(f).read()
        if BACK_A in s:
            s2 = re.sub(re.escape(BACK_A) + '.*?' + re.escape(BACK_B), lambda m: block, s, count=1, flags=re.S)
        else:
            s2 = re.sub(r'(<main\b[^>]*>)', lambda m: m.group(1) + '\n' + block, s, count=1)
        assert s2.count(BACK_A) == 1, f
        if s2 != s:
            open(f, 'w').write(s2)
        n += 1
    return n


def build(L):
    T = json.load(open(os.path.join(HERE, L + '.json')))
    t = lambda k: T[k]
    name = lambda k: t(k) if '&' in t(k) else html.escape(t(k), quote=False)   # values are HTML; a few carry a bare apostrophe
    title = lambda k: t(k).rstrip('.')                                          # "Price and market." -> menu label
    page_path, _, root = C.paths(L, 'bitcoin-data.html')
    old = open(page_path).read()
    cur = 'USD' if L == 'en' else 'EUR'
    fees = '/bitcoin-fee-index/' if L == 'en' else '/%s/%s/' % (L, C.B.GUIDES[L][1])
    i18n = {k: T[k] for k in ('updated', 'fees_equal', 'stale', 'unavailable', 'retry', 'n_block_ago', 'n_unknown', 's_halving_sub',
                              'p_chart', 'p_sats', 'p_sats_eur', 'u_s', 'u_min', 'u_h', 'u_days', 'u_years',
                              'p_min', 'p_max', 'p_aria', 'sources', 'src_one', 'asof', 'g_ytd_asof')}
    i18n.update({k: T[k] for k in ('tz', 'big') if k in T})   # optional: zone and large numbers written out (Slovak)
    i18n.update(locale=C.B.LOCALE.get(L, 'en-US'), pct='\u00a0%' if L in C.PCT_SPACE else '%', cur=cur, raw=AR_RAW, local=root + 'data/asset-returns.json', goldRaw=GOLD_RAW, goldLocal=root + 'data/bitcoin-vs-commodities.json', g_oz=T['g_oz'])
    i18n = {k: (v if not isinstance(v, str) else html.unescape(v)) for k, v in i18n.items()}  # the script sets textContent

    mp = '<a href="https://mempool.space" target="_blank" rel="noopener noreferrer">mempool.space</a>'
    cg = '<a href="https://www.coingecko.com" target="_blank" rel="noopener noreferrer">CoinGecko</a>'

    def card(key, label, sub='', cls=''):
        return '<div class="bd-m %s" data-k="%s"><span class="bd-l">%s</span><b class="bd-v">%s</b>%s</div>' % (
            cls, key, label, SKEL, ('<span class="bd-s" data-s="%s">%s</span>' % (key, sub)) if sub is not None else '')

    def links(label, items):
        return '<p class="bd-links"><span>%s</span> %s</p>' % (label, ' · '.join('<a href="%s">%s</a>' % (h, n) for h, n in items))

    def src(group, names):
        return '<p class="bd-src" data-g="%s"><i class="bd-dot"></i><span class="bd-time"></span> · %s %s <button type="button" class="bd-retry" hidden>%s</button></p>' % (
            group, t('sources'), names, t('retry'))

    def tiles(items, kind='c_data'):
        return '<div class="bd-charts">%s</div>' % ''.join(
            '<a class="bd-chart%s" href="%s"><em>%s</em><b>%s</b><span>%s</span><i aria-hidden="true">%s</i></a>' % (
                ' bd-tool' if kind == 'c_tool' else '', h, t(kind), name(k), name(k + '_p'), C.ARROW) for h, k in items)

    def sec(sid, acc, a, b, inner):
        return ('  <section id="%s" class="bd-acc-%s">\n'
                '    <div class="sec-head one"><div class="sec-copy"><h2>%s <span>%s</span></h2></div></div>\n'
                '    %s\n'
                '  </section>') % (sid, acc, t(a), t(b), inner)

    # ---- charts and tools by category ----
    mkt = [('btc-monthly-returns.html', 'c_monthly'), ('trading-volume.html', 'c_volume'), ('btc-dominance.html', 'c_dom')]
    sent = [('fear-greed.html', 'c_fear')]
    cyc = [('rainbow-chart.html', 'c_rainbow'), ('ma-200w.html', 'c_wma')] + ([('realized-price.html', 'c_rp')] if L in RP else []) + [('root-cycles.html', 'c_root')]
    if L in BC:
        mkt += [('ma-50-200d.html', 'c_ma50'), ('quarterly-returns.html', 'c_qr')]
        sent += [('rsi.html', 'c_rsi'), ('days-since-ath.html', 'c_dsa')]
        cyc.insert(2, ('ma-50w.html', 'c_ma50w'))   # next to the 200-week average
        cyc += [('bear-markets.html', 'c_bear'), ('mvrv-z-score.html', 'c_mvrv'), ('us-etf-average-price.html', 'c_etf')]
    risk = [('asset-returns.html', 'c_assets'), ('bitcoin-vs-gold.html', 'c_gold')] + ([(FVB[L], 'c_fvb')] if L in FVB else [])
    if L in BC:
        risk += [('sharpe-ratio.html', 'c_sharpe'), ('us-m2.html', 'c_m2'), ('equities-correlation.html', 'c_corr')]
    tools = [(DCA[L], 'c_dca'), ('stacking.html', 'c_stack'), ('retirement-calculator.html', 'c_retire')]
    tr = treasuries(L, T, root) if L in TR else None

    # ---- dashboard: key numbers, price chart, year-to-date card ----
    keys = '''<div class="bd-panel"><div class="bd-keys" data-g="price net">
      <div class="bd-m bd-key bd-price bd-acc-orange" data-k="price"><span class="bd-l">{k_price}
        <span class="bd-cur" role="group" aria-label="USD / EUR"><button type="button" data-cur="USD">USD</button><button type="button" data-cur="EUR">EUR</button></span></span>
        <b class="bd-v">{sk}</b><span class="bd-s" style="visibility:hidden"><em class="bd-chg" data-k="chg"></em> {k_24h}</span></div>
      {mcap}{hash}
      <div class="bd-m bd-key bd-acc-yellow"><span class="bd-l">{s_halving}</span><b class="bd-v" data-k="halving">{sk}</b><span class="bd-s" data-k="halvsub"></span></div>
    </div>
    <div class="bh-keys2" data-g="price net">{height}{fee}{sats}{supply}</div></div>'''.format(
        k_price=t('k_price'), sk=SKEL, k_24h=t('k_24h'), s_halving=t('s_halving'),
        mcap=card('mcap', t('p_mcap'), t('p_mcap_sub'), 'bd-key bd-acc-orange'), hash=card('hash', t('k_hash'), t('k_hash_sub'), 'bd-key bd-acc-blue'),
        height=card('height', t('k_height'), None), fee=card('fee', t('k_fee_sub'), None),
        sats=card('sats', t('p_sats_eur' if cur == 'EUR' else 'p_sats'), None), supply=card('supply', t('s_supply'), None))

    row = '''<div class="bh-row">
      <div class="bd-card bd-chartcard bd-acc-orange" id="bdPrice">
        <div class="bd-chead"><span class="bd-l" id="bdChartLbl">{chart}</span><span class="seg bd-range" role="group" aria-label="{chart_any}"><button type="button" class="seg-btn" data-days="30" aria-pressed="false">{p30}</button><button type="button" class="seg-btn on" data-days="90" aria-pressed="true">{p90}</button></span></div>
        <div class="bd-plot" id="bdPlot" data-state="load" aria-busy="true">
          {svg}
          <i class="bd-cross" aria-hidden="true"></i><i class="bd-dot2" aria-hidden="true"></i><div class="bd-tip" aria-hidden="true"></div>
          <div class="bd-plot-err" hidden><p>{chart_err}</p><button type="button" class="bd-retry">{retry}</button></div>
        </div>
        <div class="bd-axis"><span id="bdStart"></span><span id="bdEnd"></span></div>
        <p class="bd-range-stats"><span id="bdLow"></span><span id="bdHigh"></span></p>
        <p class="bd-sr" id="bdChartSum" aria-live="polite"></p>
        {src}
      </div>
      <div class="bd-card bh-ytd bd-acc-purple" id="macro" data-g="macro"><span class="bd-l">{mt}</span><span class="bd-s">{ms}</span>
        <dl>{rows}</dl>
        <p class="bd-asof" data-asof="macro"></p>
        <a class="bh-more" href="asset-returns.html">{cta} <span aria-hidden="true">→</span></a></div>
    </div>
    <p class="bd-note">{note}</p>'''.format(
        chart=t('p_chart').replace('{n}', '90'), chart_any=html.escape(html.unescape(t('p_chart').replace('{n}', '30 / 90'))), p30=t('p_30'), p90=t('p_90'),
        svg=CHART_SVG, chart_err=t('p_chart_err'), retry=t('retry'), mt=title('m_h2_a'), ms=t('m_h2_b'),
        rows=''.join('<div><dt>%s</dt><dd data-k="ytd-%s">%s</dd></div>' % (t(k), tk, SKEL) for tk, k in (('BTC', 'm_btc'), ('GLD', 'm_gold'), ('SPY', 'm_spx'), ('BND', 'm_bonds'))),
        cta=t('m_cta'), src=src('price', mp + ' · ' + cg), note=t('m_note'))

    # ---- live sections ----
    gold = '''<div class="bd-macro bd-gold bd-acc-yellow" id="gold" data-g="gold">
      {tiles}
    </div>
    <p class="bd-asof" data-asof="gold"></p>
    <p class="bd-note">{note}</p>
    {charts}'''.format(
        tiles=''.join('<div class="bd-m" data-k="%s"><span class="bd-l">%s</span><b class="bd-v">%s</b><span class="bd-s">%s</span></div>' % (k, t(lab), SKEL, sub)
                      for k, lab, sub in (('g-ytd', 'g_ytd', t('g_sub')), ('g-1y', 'g_1y', t('g_sub')), ('g-ratio', 'g_ratio', T.get('g_ratio_sub', 'GC=F')))),
        note=t('g_note'), charts=tiles(risk))

    net = '''<div class="bd-grid bd-net" data-g="net">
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

    supply = '''<div class="bd-grid bd-supply" data-g="supply">
      <div class="bd-card"><span class="bd-l">{s_supply}</span><b class="bd-v" data-k="supply">{sk}</b><span class="bd-s">{s_supply_sub}</span>
        <div class="bd-bar"><i data-k="supbar"></i></div><span class="bd-s"><b data-k="suppct"></b> {s_issued}</span></div>
      <div class="bd-card"><span class="bd-l">{s_halving}</span><b class="bd-v" data-k="halving">{sk}</b><span class="bd-s" data-k="halvsub"></span></div>
    </div>
    {src}'''.format(s_supply=t('s_supply'), sk=SKEL, s_supply_sub=t('s_supply_sub'), s_issued=t('s_issued'), s_halving=t('s_halving'), src=src('supply', mp))

    # (section id, accent, title key, subtitle key, content, menu entries); live cards link to their section, charts to their page
    page = lambda items: [(h, name(k)) for h, k in items]
    cats = [('market', 'orange', 'p_h2_a', 'p_h2_b', '<span id="charts"></span>' + tiles(mkt), [('#bdPrice', t('k_price'))] + page(mkt)),
            ('sentiment', 'pink', 'se_h2_a', 'se_h2_b', tiles(sent), page(sent)),
            ('cycles', 'indigo', 'cy_h2_a', 'cy_h2_b', tiles(cyc), page(cyc)),
            ('risk', 'teal', 'r_h2_a', 'r_h2_b', gold, [('#macro', title('m_h2_a'))] + page(risk))]
    if tr:
        cats.append(('institutions', 'purple', 'i_h2_a', 'i_h2_b', tr, [('#treasuries', t('i_tr'))]))
    cats += [('network', 'blue', 'n_h2_a', 'n_h2_b', net, [('#network', t(k)) for k in ('n_diff', 'n_adj', 'n_block', 'n_fees')] + [(fees, t('n_link_fees'))]),
             ('supply', 'yellow', 's_h2_a', 's_h2_b', supply, [('#supply', t('s_supply')), ('#supply', t('s_halving'))]),
             ('tools', 'green', 't_h2_a', 't_h2_b', tiles(tools, 'c_tool'), page(tools))]
    side = ''.join('<div class="bh-grp bd-acc-%s"><a class="bh-cat" href="#%s"><i></i>%s<span>%d</span></a><ul>%s</ul></div>' % (
        acc, sid, title(a), len(items), ''.join('<li><a href="%s">%s</a></li>' % it for it in items)) for sid, acc, a, b, inner, items in cats)
    chips = ''.join('<a href="#%s">%s</a>' % (sid, title(a)) for sid, acc, a, b, inner, items in cats)

    hub = '''<div class="bh-shell">
  <aside class="bh-side" id="bhSide">
    <div class="bh-search">{isearch}<input id="bhSearch" type="search" placeholder="{nav_search}" aria-label="{nav_search}" autocomplete="off"></div>
    <a class="bh-home" href="#top">{igrid}{nav_overview}</a>
    <nav aria-label="{nav_label}">{side}</nav>
    <p class="bh-none" hidden>{nav_none}</p>
  </aside>
  <div class="bh-main">
  <div class="bh-chips"><button type="button" id="bhToggle" aria-expanded="false" aria-controls="bhSide">{nav_all}</button>{chips}</div>
  <div class="bh-head">
    <div>
      <div class="eyebrow"><i></i>{eyebrow}</div>
      <h1>{h1} <span class="h1-grey">{h1g}</span></h1>
      <p class="sp-lead">{lead}</p>
    </div>
    <p class="bd-src bd-src-top" data-g="price net"><i class="bd-dot"></i><span class="bd-time">{loading}</span> · {sources} {mp} · {cg}</p>
  </div>
  <div class="bd-notice" id="bdNotice" role="status" hidden><p>{net_err}</p><button type="button" class="bd-retry">{retry}</button></div>
  {keys}
  {row}

{sections}
  </div>
</div>'''.format(isearch=ICON_SEARCH, igrid=ICON_GRID, nav_search=html.escape(html.unescape(t('nav_search'))), nav_overview=t('nav_overview'),
                 nav_label=html.escape(html.unescape(t('nav_label'))), side=side, nav_none=t('nav_none'), nav_all=t('nav_all'), chips=chips,
                 eyebrow=t('eyebrow'), h1=t('h1'), h1g=t('h1_grey'), lead=t('lead'), loading=t('loading'), sources=t('sources'), mp=mp, cg=cg,
                 net_err=t('net_err'), retry=t('retry'), keys=keys, row=row, sections='\n\n'.join(sec(sid, acc, a, b, inner) for sid, acc, a, b, inner, items in cats))
    hub = C.fix_links(L, '<body>' + hub)[len('<body>'):]

    # ---- write: replace only the hub region, keep the rest of the committed page ----
    out = re.sub(r'<main class="wrap bd-v3(?: bd-hub)?" id="top">', MAIN, old, count=1)
    if START in out:
        a, b = out.index(START), out.index(END) + len(END)
        out = out[:a] + START + '\n' + hub + '\n' + END + out[b:]
    else:
        a = out.index(MAIN) + len(MAIN)
        b = out.rindex('\n', 0, out.index('<section id="brief">'))
        out = out[:a] + '\n\n' + START + '\n' + hub + '\n' + END + '\n' + out[b:]
    if 'bd-hub.css' not in out:
        out = re.sub(r'(<link rel="stylesheet" href="([^"]*)site-v2\.min\.css\?v=\d+">)',
                     lambda m: '%s\n<link rel="stylesheet" href="%sbd-hub.css?v=%s">' % (m.group(1), m.group(2), HUB_V), out, count=1)
        out = re.sub(r'(<script src="([^"]*)btc-data\.js\?v=\d+" defer></script>)',
                     lambda m: '%s\n<script src="%sbd-hub.js?v=%s" defer></script>' % (m.group(1), m.group(2), HUB_V), out, count=1)
    out = re.sub(r'bd-hub\.(css|js)\?v=\d+', lambda m: 'bd-hub.%s?v=%s' % (m.group(1), HUB_V), out)
    out = re.sub(r'btc-data\.js\?v=\d+', 'btc-data.js?v=' + DATA_V, out)
    if L in TR and 'btc-treasuries.js?v=' not in out:
        out = re.sub(r'(<script src="([^"]*)btc-data\.js\?v=\d+" defer></script>)',
                     lambda m: '%s\n<script src="%sbtc-treasuries.js?v=%s" defer></script>' % (m.group(1), m.group(2), TR_V), out, count=1)
    out = re.sub(r'btc-treasuries\.js\?v=\d+', 'btc-treasuries.js?v=' + TR_V, out)
    out = brief_section(L, out)
    out = re.sub(r'(<script type="application/json" id="bdI18n">).*?(</script>)',
                 lambda m: m.group(1) + json.dumps(i18n, ensure_ascii=False).replace('</', '<\\/') + m.group(2), out, count=1, flags=re.S)
    for needle in ('bd-hub.css', 'bd-hub.js', START, END, MAIN, 'id="bdSpark"', 'id="brief"', 'btc-data.js?v=' + DATA_V):
        assert out.count(needle) == 1, '%s: expected exactly one %r, found %d' % (page_path, needle, out.count(needle))
    open(page_path, 'w').write(out)
    n = backlinks(L, T, [h for h, k in mkt + sent + cyc + risk + tools] + [fees])
    print('%s: %d bytes, back link on %d chart pages' % (L, len(out), n))


if __name__ == '__main__':
    for L in sys.argv[1:]:
        build(L)
