"""Second links line in the methodology section of the December chart pages (EN + SK).

Used by btc-charts/build_charts.py and realized-price/build_rp.py. It connects those pages to the
older tools, the glossary and one Brief story. Kept apart from the <lang>.json texts, so
proofreading those files and changing links do not collide. Other languages get no line.

Rules (handover 2026-12-29): descriptive anchors, one anchor per destination on a page, at most
5 links, no buy or sell reading. A story is linked by its own title.
"""
LABELS = {
    # key: (EN path, EN anchor, SK path, SK anchor)
    'monthly': ('/btc-monthly-returns.html', 'Bitcoin monthly returns', '/sk/btc-monthly-returns.html', 'Mesačné výnosy Bitcoinu'),
    'rainbow': ('/rainbow-chart.html', 'Bitcoin Rainbow Chart', '/sk/rainbow-chart.html', 'Dúhový graf Bitcoinu'),
    'asset': ('/asset-returns.html', 'Asset class returns', '/sk/asset-returns.html', 'Výnosy tried aktív'),
    'ma200': ('/ma-200w.html', 'Bitcoin 200-week moving average', '/sk/ma-200w.html', '200-týždňový kĺzavý priemer Bitcoinu'),
    'realized': ('/realized-price.html', 'Bitcoin realized price', '/sk/realized-price.html', 'Realizovaná cena Bitcoinu'),
    'bear': ('/bear-markets.html', 'Bitcoin bear markets compared', '/sk/bear-markets.html', 'Medvedie trhy Bitcoinu v porovnaní'),
    'glossary': ('/bitcoin-glossary/', 'Bitcoin glossary', '/sk/bitcoin-slovnik/', 'Bitcoin slovník'),
    'g_drawdown': ('/bitcoin-glossary/#drawdown', 'What a Bitcoin drawdown means', '/sk/bitcoin-slovnik/#drawdown', 'Čo znamená prepad ceny Bitcoinu'),
    'g_etf': ('/bitcoin-glossary/#spot-bitcoin-etf', 'What a spot Bitcoin ETF is', '/sk/bitcoin-slovnik/#spot-bitcoin-etf', 'Čo je spotový bitcoinový fond obchodovaný na burze'),
    'g_ma200': ('/bitcoin-glossary/#200-week-ma', 'Definition of the Bitcoin 200-week moving average', '/sk/bitcoin-slovnik/#200-week-ma', 'Vysvetlenie 200-týždňového kĺzavého priemeru Bitcoinu'),
    'g_m2': ('/bitcoin-glossary/#m2', 'What the US M2 money supply measures', '/sk/bitcoin-slovnik/#m2', 'Čo meria peňažná zásoba M2 v USA'),
    'g_asset': ('/bitcoin-glossary/#asset-class-returns', 'What asset class returns show', '/sk/bitcoin-slovnik/#asset-class-returns', 'Čo ukazujú výnosy tried aktív'),
    's_five': ('/stories/five-charts-say-this-looks-like-every-bitcoin-bottom/', 'Five Charts Say This Looks Like Every Bitcoin Bottom',
               '/sk/stories/pat-grafov-toto-vyzera-ako-kazde-dno/', 'Päť grafov, ktoré dokazujú, že sme v zóne historického dna'),
    's_2026': ('/stories/2026-was-brutal-10-lessons-for-2027/', '2026 Was Brutal. 10 Lessons for 2027',
               '/sk/stories/bitcoin-2026-10-lekcii-pre-rok-2027/', 'Bitcoin 2026: 10 lekcií pre rok 2027'),
    's_etf': ('/stories/bitcoin-etfs-record-november-outflows/', 'Bitcoin ETFs post their worst month ever: about $5.5 billion out in November',
              '/sk/stories/bitcoin-etf-rekordny-odliv-november/', 'Bitcoin ETF zažili najhorší mesiac, v novembri z nich odišlo asi 5,5 miliardy'),
}
PAGES = {
    'realized-price.html': ['g_drawdown', 'bear', 's_five'],
    'bear-markets.html': ['monthly', 'rainbow', 'g_drawdown', 's_2026'],
    'quarterly-returns.html': ['monthly', 'asset', 'glossary'],
    'mvrv-z-score.html': ['realized', 'rainbow', 'g_drawdown'],
    'us-etf-average-price.html': ['g_etf', 'monthly', 's_etf'],
    'days-since-ath.html': ['rainbow', 'g_drawdown'],
    'equities-correlation.html': ['asset', 'g_asset'],
    'ma-50-200d.html': ['ma200', 'g_ma200'],
    'ma-50w.html': ['ma200', 'rainbow'],
    'rsi.html': ['rainbow', 'g_drawdown'],
    'sharpe-ratio.html': ['asset', 'monthly'],
    'us-m2.html': ['g_m2', 'asset'],
}
STORY = {'en': 'From the Brief:', 'sk': 'Z Briefu:'}


def line(L, page):
    """'\\n    <p class="bd-links">…</p>' for EN and SK, '' for other languages."""
    if L not in STORY or page not in PAGES:
        return ''
    out = []
    for k in PAGES[page]:
        en_url, en, sk_url, sk = LABELS[k]
        url, text = (en_url, en) if L == 'en' else (sk_url, sk)
        out.append('%s<a href="%s">%s →</a>' % (STORY[L] + ' ' if k.startswith('s_') else '', url, text.replace('&', '&amp;')))
    return '\n    <p class="bd-links">%s</p>' % ' · '.join(out)
