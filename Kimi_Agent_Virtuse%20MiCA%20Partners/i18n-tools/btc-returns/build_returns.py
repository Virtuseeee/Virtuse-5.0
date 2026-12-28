#!/usr/bin/env python3
"""Bitcoin returns by month and by year (EN, design v2), from the heatmap's own data.

usage: python3 build_returns.py            build everything
       python3 build_returns.py --monthly  only when a month has closed since the last build, or a
                                           new year has its first daily close
                                           (the daily GitHub Action; between builds btc-returns.js
                                           keeps the numbers current in the browser)

Writes
  /bitcoin-returns/<month>/   12 pages: average, median, share of years higher, best and worst
                              year, year-by-year table, bar chart, rank against the other months
  /bitcoin-returns/<year>/    2011 to the running year (YTD): monthly returns, start and end price,
                              max drawdown, best and worst month, comparison with the year before
  /bitcoin-returns/           noindex redirect to the heatmap
  btc-monthly-returns.html    the heatmap page gets the title, a best/worst-month block, link grids
                              to every month and year page, 5 FAQ and JSON-LD (Dataset, FAQPage,
                              BreadcrumbList); edited in i18n-tools/legacy/src/en/ and rebuilt with
                              build_legacy.py
  sitemap.xml                 block BTC-RETURNS:START/END (indexable pages only) + the hub's lastmod

Data: data/btc-monthly-returns.json (btc-monthly-build/build.mjs, daily). Every number and every
data sentence comes from /btc-returns.js, run here in Node and again in the browser, so the pages
and the heatmap use one set of return rules. A month counts as complete only when the data holds its
last daily close. A page with fewer than 3 complete data points is noindex and left out of the sitemap;
the running year is indexable as soon as it has a year-to-date value.
"""
import calendar, datetime, html, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(TOOLS, 'fee-index'))
sys.path.insert(0, os.path.join(TOOLS, 'legacy'))
import build_fee_index as F
import build_legacy
C, SITE, ORIGIN = F.C, F.SITE, F.ORIGIN
REPO = os.path.dirname(SITE)
JS_V = '4'
DATA_FILE = os.path.join(SITE, 'data', 'btc-monthly-returns.json')
HUB = 'btc-monthly-returns.html'
HUB_SRC = os.path.join(TOOLS, 'legacy', 'src', 'en', HUB)
# Dataset contentUrl: GitHub main, the copy the daily Action keeps fresh. The file on virtuse.com
# is only the last deployed copy (audits/data-freshness-2026-11-26.md, option C).
DATA_URL = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/btc-monthly-returns.json'
STATE = os.path.join(HERE, 'state.json')   # last complete month of the last build (not deployed: i18n-tools/)
esc = html.escape

CSS = '''<style>
.page-vbr .buy-hero2{padding-bottom:8px}
.vbr-crumbs{font-size:13px;color:var(--muted);margin-bottom:6px}
.vbr-crumbs a{color:var(--muted);text-underline-offset:3px}
.vbr-crumbs a:hover{color:var(--text)}
.vbr{margin-top:8px}
.vbr-asof{font-size:13px;color:var(--muted);margin:0 0 14px;text-align:center}
.vbr-tiles{grid-template-columns:repeat(5,1fr);margin-bottom:22px}
.vbr-tiles .bd-v{font-size:26px}
.vbr-tiles .bd-v a{color:inherit;text-decoration:none}
.vbr-tiles .bd-v a:hover{text-decoration:underline;text-underline-offset:4px}
.vbr-sub{font-size:13px;color:var(--muted)}
.vbr-obs{font-size:17px;line-height:1.65;color:var(--text);max-width:860px;margin:0 0 12px}
.vbr-note{font-size:12px;color:var(--muted);line-height:1.6;max-width:860px;margin:10px 0 0}
.vbr-chartbox{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px 10px 6px;margin:22px 0 8px}
.vbr-chart{display:block;width:100%;height:auto}
.vbr-chart .grid{stroke:rgba(255,255,255,.07);stroke-width:1}
.vbr-chart .zero{stroke:rgba(255,255,255,.28);stroke-width:1}
.vbr-chart .ax{fill:#9aa3ad;font:500 12px var(--mono)}
.vbr-chart .cut{fill:#e6edf3;font:600 12px var(--mono)}
.vbr-chart rect.up{fill:rgb(46,160,90)}
.vbr-chart rect.dn{fill:rgb(210,60,60)}
.vbr-chart rect.cur{opacity:.45}
.vbr-h{font-size:28px;font-weight:700;line-height:1.2;letter-spacing:-.01em;margin:44px 0 16px}
.vbr-h span,.vbr-h3 span{color:var(--muted);font-weight:500}
.vbr-h3{font-size:20px;font-weight:650;margin:34px 0 14px}
.vbr-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--card);max-width:860px}
.vbr-table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap}
.vbr-table th,.vbr-table td{padding:9px 12px;text-align:right;border-bottom:1px solid var(--line)}
.vbr-table thead th{font:600 12px var(--sans);color:var(--muted)}
.vbr-table th.vbr-a,.vbr-table td.vbr-a{text-align:left}
.vbr-table td.vbr-a a{color:var(--text);text-underline-offset:3px}
.vbr-table td.vbr-a span{font-size:12px;color:var(--muted);margin-left:4px}
.vbr-table tbody tr:last-child td{border-bottom:0}
.vbr-table td.vbr-r{min-width:78px}
.vbr-table tr.vbr-me td{font-weight:700;color:var(--text)}
.vbr-table tr.vbr-me td:first-child{box-shadow:inset 3px 0 0 var(--orange)}
.vbr-table tr.vbr-cur td,.vbr-table tr.vbr-fut td{color:var(--muted)}
.vbr-table tr.vbr-tot td{font-weight:700;border-top:1px solid var(--line-strong)}
.vbr-pn{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;max-width:860px;margin:28px 0 0;font-size:15px;font-weight:600}
.vbr-pn a{color:var(--text);text-underline-offset:3px}
.vbr-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.vbr-cards.vbr-years{grid-template-columns:repeat(8,1fr)}
.vbr-card{background:var(--card);border:1px solid transparent;border-radius:12px;padding:12px 14px;display:grid;gap:3px;text-decoration:none;transition:background .2s,border-color .2s}
.vbr-card:hover{background:var(--card-hover);border-color:var(--line-strong)}
.vbr-card b{color:var(--text);font-size:15px}
.vbr-card span{color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.vbr-card span.pos{color:#b8f0c8}.vbr-card span.neg{color:#ffc4c4}
.vbr-hub{max-width:1200px;margin:0 auto;padding:8px 0 24px}
.vbr-hub .sec-head{margin-bottom:22px}
.vbr-hub .vbr-tiles{grid-template-columns:repeat(4,1fr)}
@media (max-width:900px){.vbr-tiles,.vbr-hub .vbr-tiles{grid-template-columns:1fr 1fr}.vbr-cards{grid-template-columns:repeat(3,1fr)}.vbr-cards.vbr-years{grid-template-columns:repeat(4,1fr)}}
@media (max-width:600px){.vbr-chart .ax,.vbr-chart .cut{font-size:21px}.vbr-tiles .bd-v{font-size:20px}.vbr-obs{font-size:16px}.vbr-h{font-size:23px}.vbr-table{font-size:13px}.vbr-table th,.vbr-table td{padding:8px 9px}.vbr-cards{grid-template-columns:1fr 1fr}.vbr-cards.vbr-years{grid-template-columns:repeat(3,1fr)}}
</style>
'''

# Month and year pages. The first three are the data cluster (handover PROMPT-claude-seo-traffic-fixes-2026-11-17):
# monthly returns, 200-week moving average, retirement calculator, with the anchors people search for.
RELATED = [
    ('/btc-monthly-returns.html', 'Bitcoin monthly returns', 'Every month since 2010 in one table, in USD or EUR.'),
    ('/ma-200w.html', 'Bitcoin 200-week moving average', "Bitcoin's long-term average price, updated daily."),
    ('/retirement-calculator.html', 'Bitcoin retirement calculator', 'How much Bitcoin a retirement plan might need.'),
    ('/bitcoin-dca-calculator/', 'DCA calculator', 'What regular weekly or monthly buys would have returned.'),
    ('/asset-returns.html', 'Asset returns', 'Bitcoin against stocks, bonds and gold, year by year.'),
    ('/bitcoin-vs-gold.html', 'Bitcoin vs gold', 'Returns against gold, silver and oil since 2016.'),
]
# related block on the heatmap page (handover HANDOVER-seo-quickwins-2026-10-26.md; 2026-11-17: the retirement
# calculator replaces Stacking Strategist so the cluster links both ways; the year pages are in the grid above)
HUB_RELATED = [
    ('/ma-200w.html', 'Bitcoin 200-week moving average', "Bitcoin's long-term average price, updated daily."),
    ('/retirement-calculator.html', 'Bitcoin retirement calculator', 'How much Bitcoin a retirement plan might need.'),
    ('/asset-returns.html', 'Asset class returns', 'Bitcoin against stocks, bonds and gold, year by year.'),
    ('/rainbow-chart.html', 'Bitcoin Rainbow Chart', 'A long-term log chart of the Bitcoin price in coloured bands.'),
    ('/bitcoin-glossary/', 'Bitcoin glossary', 'Plain definitions, EU rules, tax and macro, with sources.'),
    ('/bitcoin-vs-gold.html', 'Bitcoin vs gold', 'Returns against gold, silver and oil since 2016.'),
]
# 2026-11-29 (internal-linking handover): Rainbow Chart and glossary replace the DCA calculator and Funds vs
# Bitcoin on the hub only (both stay linked from retirement, bitcoin-data and their own rows); the SK row is
# written from HUB_RELATED_SK by build_hub_sk, in the same order.
HUB_RELATED_SK = [
    ('/sk/ma-200w.html', '200-týždňový kĺzavý priemer Bitcoinu', 'Dlhodobá priemerná cena Bitcoinu, aktualizovaná každý deň.'),
    ('/sk/retirement-calculator.html', 'Dôchodková kalkulačka Bitcoinu', 'Koľko Bitcoinu by mohol potrebovať plán na dôchodok.'),
    ('/sk/asset-returns.html', 'Výnosy tried aktív', 'Bitcoin oproti akciám, dlhopisom a zlatu, rok po roku.'),
    ('/sk/rainbow-chart.html', 'Dúhový graf Bitcoinu', 'Dlhodobý logaritmický graf ceny Bitcoinu vo farebných pásmach.'),
    ('/sk/bitcoin-slovnik/', 'Bitcoin slovník', 'Pojmy zrozumiteľne, pravidlá EÚ, dane a makro, so zdrojmi.'),
    ('/sk/bitcoin-vs-gold.html', 'Bitcoin oproti zlatu', 'Výnosy oproti zlatu, striebru a rope od roku 2016.'),
]
HUB_SRC_SK = os.path.join(TOOLS, 'legacy', 'src', 'sk', HUB)
MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
MONTHS_SK = ['január', 'február', 'marec', 'apríl', 'máj', 'jún', 'júl', 'august', 'september', 'október', 'november', 'december']
MONTHS_SK_GEN = ['januára', 'februára', 'marca', 'apríla', 'mája', 'júna', 'júla', 'augusta', 'septembra', 'októbra', 'novembra', 'decembra']

DISCLAIMER = ('Prices: CoinMetrics daily Bitcoin reference rate in US dollars. Past performance does not guarantee future results. '
              'Not investment advice. Virtuse never holds your keys or funds.')


def render():
    """Run btc-returns.js in Node on the data file; returns the model's rendered pieces."""
    js = r'''
const R = require(process.argv[1]), d = require(process.argv[2]);
const now = process.env.VBR_NOW ? new Date(process.env.VBR_NOW) : new Date();
const M = R.model(d, now);
const out = { asOf: d.asOf, cy: M.dataY, cm: M.dataM, fy: M.fy, lastY: M.lastY, lastM: M.lastM, firstMonth: d.firstClose.month,
  months: [1,2,3,4,5,6,7,8,9,10,11,12].map(m => R.renderMonth(M, m)),
  years: M.yearList.map(y => R.renderYear(M, y)), hub: R.renderHub(M) };
// raw month facts for the Slovak FAQ (same model as the English tiles and FAQ)
const ly = M.fullYears[M.fullYears.length - 1];
out.facts = { lastY: M.lastY, lastM: M.lastM, cy: M.cy, allPos: M.allPos, allN: M.allN,
  months: M.months.map(o => ({ m: o.m, med: o.med, avg: o.avg, pos: o.pos, n: o.n, first: o.list[0].y, cur: !!o.cur,
    best: { y: o.best.y, v: o.best.v }, worst: { y: o.worst.y, v: o.worst.v } })),
  ly: ly, lyRet: M.years[ly].ret, fx0: M.fx[(ly - 1) + '-12'], fx1: M.fx[ly + '-12'] };
process.stdout.write(JSON.stringify(out));
'''
    r = subprocess.run(['node', '-e', js, os.path.join(SITE, 'btc-returns.js'), DATA_FILE], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def last_day(y, m):
    return '%d-%02d-%02d' % (y, m, calendar.monthrange(y, m)[1])


def related(items=RELATED):
    cards = ''.join('<a class="gcard" href="%s"><b>%s</b><span>%s</span></a>' % (u, esc(t), esc(p)) for u, t, p in items)
    return '''<section id="related">
    <div class="sec-head one"><div class="sec-copy"><h2>Related <span>tools and data</span></h2></div></div>
    <div class="gcards">%s</div>
  </section>''' % cards


def related_sk(items):
    cards = ''.join('<a class="gcard" href="%s"><b>%s</b><span>%s</span></a>' % (u, esc(t), esc(p)) for u, t, p in items)
    return '''<section id="related">
    <div class="sec-head one"><div class="sec-copy"><h2>Súvisiace <span>nástroje a dáta</span></h2></div></div>
    <div class="gcards">%s</div>
  </section>''' % cards


def page(rel, url, title, desc, crumbs, h1, h1_grey, lead, block, robots, dataset, asof):
    t = {k: v for k, v in json.load(open(os.path.join(TOOLS, 'bitcoin-data', 'en.json'))).items() if k.startswith('b_') or k == 'email'}
    ld = {'@context': 'https://schema.org', '@graph': F.org_ld() + [F.crumbs_ld(crumbs), dataset]}
    out = F.head('en', title, desc, url, [('en', url), ('x-default', url)], ld, robots=robots, title_max=60)
    out = out.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com", 1)
    out = out.replace('</head>', CSS + '</head>', 1)
    nav, foot = F.chrome('en', lambda x: '/' + HUB if x == 'en' else '/%s/%s' % (x, HUB))
    nav = nav.replace('<div class="nav-group current" id="ng-services">', '<div class="nav-group" id="ng-services">')
    nav = nav.replace('<div class="nav-group" id="ng-learn">', '<div class="nav-group current" id="ng-learn">')
    trail = ' · '.join('<a href="%s">%s</a>' % (u, esc(n)) for n, u in crumbs[1:-1]) + ' · <span aria-current="page">%s</span>' % esc(crumbs[-1][0])
    out += '''<body class="page-buy page-data page-vbr no-split">
{nav}

<main class="wrap bd-v3 bd-acc-teal" id="top">
  <div class="buy-hero2 pf-hero">
    <nav class="vbr-crumbs" aria-label="Breadcrumb">{trail}</nav>
    <h1>{h1} <span class="h1-grey">{h1g}</span></h1>
    <p class="sp-lead">{lead}</p>
  </div>

  <section id="returns" class="vbr">
    <p class="vbr-asof">Data as of {date} · US dollars · CoinMetrics daily reference rate</p>
    <div data-vbr="{spec}" data-asof="{asof}">
{block}
    </div>
  </section>

  {related}

  {brief}

  <p class="tx-fine fi-disc">{disc}</p>
  {foot}
</main>

'''.format(nav=nav, trail=trail, h1=h1, h1g=h1_grey, lead=lead, date=F.date_str(asof, 'en'), spec=block[0], asof=asof, block=block[1],
           related=related(), brief=F.brief_card('en', t, 'btc_returns_brief'), disc=DISCLAIMER, foot=foot)
    sc = C.scripts('/')
    out += sc.replace('<script src="/site-v2.js', '<script src="/btc-returns.js?v=%s" defer></script>\n<script src="/site-v2.js' % JS_V, 1)
    F.check_text(out, rel)
    F.write(rel, out)


def dataset(name, desc, url, cover, asof):
    return {'@type': 'Dataset', 'name': name, 'description': desc, 'url': ORIGIN + url, 'dateModified': asof, 'temporalCoverage': cover,
            'variableMeasured': ['Bitcoin monthly return (USD)', 'Bitcoin month-end close (USD)'], 'creator': {'@id': ORIGIN + '/#org'},
            'isAccessibleForFree': True, 'inLanguage': 'en',
            'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': DATA_URL}]}


def build_month(R, m):
    X = R['months'][m - 1]
    if not X['n']:
        return None
    url = '/bitcoin-returns/%s/' % X['slug']
    prev = calendar.month_name[12 if m == 1 else m - 1]
    lead = ('How Bitcoin did in %s in every year since %d: the return from the last close of %s to the last close of %s, '
            'the average and the median, how many years closed higher, and where %s ranks among the 12 months.') % (X['name'], X['first'], prev, X['name'], X['name'])
    crumbs = [('Home', '/'), ('Bitcoin Data', '/bitcoin-data.html'), ('Monthly Returns', '/' + HUB), (X['name'], url)]
    ds = dataset('Bitcoin returns in %s, %s' % (X['name'], X['range']),
                 "Bitcoin's return in %s of every year from %d to %d (last close of %s to last close of %s, US dollars), with the average, median, "
                 'share of years that closed higher and the rank against the other months. Source: CoinMetrics daily reference rate. Updated daily.'
                 % (X['name'], X['first'], X['last'], prev, X['name']),
                 url, '%d-%02d-01/%s' % (X['first'], m, last_day(X['last'], m)), R['asOf'])
    page('bitcoin-returns/%s/index.html' % X['slug'], url, X['title'], X['desc'], crumbs, 'Bitcoin Returns in ' + X['name'], X['range'], lead,
         ('month:%d' % m, X['html']), 'index, follow' if X['indexable'] else 'noindex, follow', ds, R['asOf'])
    return url, X['indexable']


def build_year(R, Y):
    y = Y['y']
    url = '/bitcoin-returns/%d/' % y
    if Y['ytd']:
        lead = ("Bitcoin's return in each month of %d so far, the price at the end of %d and today, the deepest fall from a high this year, "
                'and how the same months compare with %d.') % (y, y - 1, y - 1)
    else:
        lead = ("Bitcoin's return in each month of %d, the price at the start and end of the year, its high, low and deepest fall from a high, "
                'and how %d compares with %d.') % (y, y, y - 1)
    crumbs = [('Home', '/'), ('Bitcoin Data', '/bitcoin-data.html'), ('Monthly Returns', '/' + HUB), (Y['label'], url)]
    cover = '%d-01-01/%s' % (y, R['asOf'] if Y['ytd'] else '%d-12-31' % y)
    ds = dataset('Bitcoin monthly returns in %s' % Y['label'],
                 "Bitcoin's return in each month of %d%s (month-end closes, US dollars), the yearly return, the highest and lowest daily close and "
                 'the maximum drawdown within the year. Source: CoinMetrics daily reference rate. Updated daily.' % (y, ' to date' if Y['ytd'] else ''),
                 url, cover, R['asOf'])
    page('bitcoin-returns/%d/index.html' % y, url, Y['title'], Y['desc'], crumbs, 'Bitcoin Returns %d' % y,
         'year to date' if Y['ytd'] else 'month by month', lead, ('year:%d' % y, Y['html']),
         'index, follow' if Y['indexable'] else 'noindex, follow', ds, R['asOf'])
    return url, Y['indexable']


def build_stub():
    out = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Bitcoin Monthly Returns | Virtuse</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{o}/{hub}">
<meta http-equiv="refresh" content="0; url=/{hub}">
<script>location.replace("/{hub}");</script>
</head>
<body>
<p><a href="/{hub}">Continue to Bitcoin monthly returns</a></p>
</body>
</html>
'''.format(o=ORIGIN, hub=HUB)
    p = os.path.join(SITE, 'bitcoin-returns', 'index.html')
    open(p, 'w').write(out)


# ---------------------------------------------------------------- hub (heatmap page)
BACK = re.compile(r'<!-- BD-BACK:START -->.*?<!-- BD-BACK:END -->\n', re.S)


def build_legacy_hub(L):
    """build_legacy.build, keeping the "Back to Bitcoin Data" link: it was added to the built page only,
    so a plain rebuild (the monthly Action) would drop it."""
    path = os.path.join(SITE, '' if L == 'en' else L, HUB)
    back = BACK.search(open(path, encoding='utf-8').read())
    build_legacy.build(L, HUB)
    s = open(path, encoding='utf-8').read()
    if back and not BACK.search(s):
        s, n = re.subn(r'(\n[ \t]*<div class="buy-hero2)', lambda m: '\n' + back.group(0).rstrip('\n') + m.group(1), s, count=1)
        assert n == 1, 'hero in ' + path
        open(path, 'w', encoding='utf-8').write(s)


def build_hub(R):
    s = open(HUB_SRC).read()
    H = R['hub']
    title = H['title']   # title and description come from btc-returns.js, which also refreshes them in the browser
    assert len(title) <= 60, title
    s = re.sub(r'<title>[^<]*</title>', '<title>%s</title>' % esc(title, False), s, count=1)
    for prop in ('og:title', 'twitter:title'):
        attr = 'property' if prop.startswith('og') else 'name'
        s = re.sub(r'(<meta %s="%s" content=")[^"]*' % (attr, prop), lambda m: m.group(1) + esc(title), s, count=1)
    bw = best_worst(H)
    thru = H['dataThru']
    desc = H['desc']
    assert 120 <= len(desc) <= 155, desc
    # the lead under the H1 answers the query directly: what, since when, which currency, best and worst month
    lead = ("Bitcoin's monthly returns since August 2010 in one heatmap: each month's return from the last close of the month "
            "before, in US dollars or euros, with the average and median for every month. By median, "
            '<a href="%s">%s</a> has been the strongest month (%s) and <a href="%s">%s</a> the weakest (%s). '
            'The data runs through %s and updates every day.' % (bw['best'][0], bw['best'][1], bw['best'][2],
                                                                    bw['worst'][0], bw['worst'][1], bw['worst'][2], thru))
    s, n = re.subn(r'<p class="hero-desc">.*?</p>', lambda m: '<p class="hero-desc">%s</p>' % lead, s, count=1, flags=re.S)
    assert n == 1, 'hero-desc'
    for name, attr in (('description', 'name'), ('og:description', 'property'), ('twitter:description', 'name')):
        s = re.sub(r'(<meta %s="%s" content=")[^"]*' % (attr, name), lambda m: m.group(1) + esc(desc), s, count=1)

    url = '/' + HUB
    faq = [
        ('What are Bitcoin monthly returns?',
         "A Bitcoin monthly return is how much the price changed over one calendar month, from the last daily close of the "
         "month before to the last daily close of the month. This page shows that return for every month since August 2010 in "
         "one heatmap, in US dollars or euros, with the average, the median and how often each month closed higher."),
        ('Where can I see BTC monthly returns by month?',
         'In the heatmap at the top of this page: one row per year since 2010 and one column per month, in USD or EUR, with a '
         "quarterly view as well. Each calendar month also has its own page with every year's return, and each year has a "
         'page with its twelve months. The data runs through %s and updates every day.' % thru),
    ] + H['faq']
    ld = {'@context': 'https://schema.org', '@graph': F.org_ld() + [
        F.crumbs_ld([('Home', '/'), ('Bitcoin Data', '/bitcoin-data.html'), ('Monthly Returns', url)]),
        {'@type': 'Dataset', 'name': 'Bitcoin monthly returns since 2010',
         'description': "Bitcoin's return in every month since August 2010 (last close of the previous month to the last close of the month), in US dollars "
                        'and euros, with the average, median and share of positive months for each calendar month and quarter. Source: CoinMetrics daily '
                        'reference rate and ECB EUR/USD. Updated daily.',
         'url': ORIGIN + url, 'dateModified': R['asOf'], 'temporalCoverage': '%s-01/%s' % (R['firstMonth'], R['asOf']),
         'variableMeasured': ['Bitcoin monthly return (USD)', 'Bitcoin monthly return (EUR)', 'Bitcoin month-end close (USD)'],
         'creator': {'@id': ORIGIN + '/#org'}, 'isAccessibleForFree': True, 'inLanguage': 'en',
         'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'application/json', 'contentUrl': DATA_URL}]},
        F.faq_ld([(q, a) for q, a in faq])]}
    block = '<!-- BTC-RETURNS-LD:START -->\n<script type="application/ld+json">%s</script>\n<!-- BTC-RETURNS-LD:END -->\n' % json.dumps(ld, ensure_ascii=False, indent=2)
    s = re.sub(r'<!-- BTC-RETURNS-LD:START -->.*?<!-- BTC-RETURNS-LD:END -->\n', '', s, flags=re.S)
    s = s.replace('</head>', block + '</head>', 1)

    faq_html = '\n    '.join('<details%s><summary>%s</summary><p>%s</p></details>' % (' open' if i == 0 else '', esc(q, False), esc(a, False)) for i, (q, a) in enumerate(faq))
    slot = '''<!-- V2:AFTER-LEGACY -->
<style data-v2>
{css}</style>
<section id="by-month" class="vbr-hub">
    <div data-vbr="hub" data-asof="{asof}">
{html}
    </div>
  </section>

  <section id="faq" class="qa">
    <div class="sec-head one"><div class="sec-copy"><h2>Questions <span>and answers</span></h2></div></div>
    {faq}
  </section>

  {related}
  <script src="/btc-returns.js?v={v}" defer></script>
<!-- /V2:AFTER-LEGACY -->
'''.format(css=CSS[len('<style>\n'):-len('</style>\n')], asof=R['asOf'], html=H['html'], faq=faq_html, related=related(HUB_RELATED), v=JS_V)
    s = re.sub(r'<!-- V2:AFTER-LEGACY -->.*?<!-- /V2:AFTER-LEGACY -->\n\n?', '', s, flags=re.S)   # slot + the blank line added below
    i = s.index('<!-- ===== NEWSLETTER ===== -->')
    s = s[:i] + slot + '\n' + s[i:]
    open(HUB_SRC, 'w').write(s)
    build_legacy_hub('en')
    out = open(os.path.join(SITE, HUB)).read()
    part = out[out.index('<section id="by-month"'):out.index('<section id="brief">')]
    vis = re.sub(r'<[^>]+>', ' ', re.sub(r'<script\b.*?</script>|<style\b.*?</style>', '', part, flags=re.S))
    if '—' in vis or '{' in vis:
        sys.exit('%s: em dash or unfilled placeholder in the returns block' % HUB)
    print('%-48s %6d bytes' % (HUB, len(out)))
    build_hub_sk(R, bw)
    build_hub_de_title(R)


def best_worst(H):
    """(url, month name, median) of the strongest and weakest month, read from the hub's own tiles."""
    out = {}
    for key, label in (('best', 'Strongest'), ('worst', 'Weakest')):
        m = re.search(label + r' month \(median\)</span><b class="bd-v"><a href="([^"]+)">([^<]+)</a></b><span class="vbr-sub">([^ ]+) ', H['html'])
        assert m, 'tile ' + label
        out[key] = m.groups()
    return out


def sk_pct(v):
    """'+11.7%' -> '+11,7 %' (decimal comma, no-break space before %)."""
    return v.replace('.', ',').replace('%', '\u00a0%')


def sk_pv(v):
    """A raw return as Slovak text, rounded like pct() in btc-returns.js: '+8,5 %', '−37,0 %', '+451 %'."""
    p = v * 100
    a = abs(p)
    if a < 0.05:
        return '0,0\u00a0%'
    t = '{:,}'.format(round(a)).replace(',', '\u00a0') if a >= 100 else ('%.1f' % a).replace('.', ',')
    return ('+' if p > 0 else '\u2212') + t + '\u00a0%'


def sk_from(n):
    """'z' or 'zo' before a number, by how the Slovak number word starts: zo before s/š (zo 16, zo 4, zo 195), else z."""
    d = str(n)
    if 10 <= n <= 19:
        return 'zo' if n in (14, 16, 17) else 'z'
    return 'zo' if d[0] in ('1467' if n >= 100 else '467') else 'z'


def sk_in(n):
    """'v' or 'vo' before a number (vo štyroch, vo štrnástich)."""
    lead = str(n)
    if 10 <= n <= 19:
        return 'vo' if n == 14 else 'v'
    return 'vo' if lead[0] == '4' and len(lead) in (1, 2, 3) else 'v'


MONTHS_SK_LOC = ['januári', 'februári', 'marci', 'apríli', 'máji', 'júni', 'júli', 'auguste', 'septembri', 'októbri', 'novembri', 'decembri']


def faq_sk(R):
    """The Slovak FAQ: the same eleven questions as the English hub, from the same model numbers (R['facts'])."""
    F_ = R['facts']
    Ms = F_['months']
    nom = lambda o: MONTHS_SK[o['m'] - 1]
    cap = lambda t: t[:1].upper() + t[1:]
    by = lambda k, d: sorted(Ms, key=lambda o: d * -o[k])[0]
    bm, wm, ba, wa = by('med', 1), by('med', -1), by('avg', 1), by('avg', -1)
    # share of positive years; months with the same pos and n are a tie, as in btc-returns.js
    shr = lambda o: o['pos'] / o['n']
    bs = sorted(Ms, key=lambda o: -shr(o))[0]
    ws = sorted(Ms, key=lambda o: shr(o))[0]
    tie = lambda x: [MONTHS_SK[o['m'] - 1] for o in Ms if o['pos'] == x['pos'] and o['n'] == x['n']]
    names = lambda t: t[0] if len(t) < 2 else ', '.join(t[:-1]) + ' a ' + t[-1]
    yrs = lambda o: '%d %s %d rokov' % (o['pos'], sk_from(o['n']), o['n'])
    tb, tw = tie(bs), tie(ws)
    often = (('Najčastejšie skončili vyššie %s (každý %s)' if len(tb) > 1 else 'Najčastejšie skončil vyššie %s (%s)') % (names(tb), yrs(bs)) +
             ', najmenej často %s (%d %s %d)' % (names(tw), ws['pos'], sk_from(ws['n']), ws['n']))
    thru_gen = '%s %d' % (MONTHS_SK_GEN[F_['lastM'] - 1], F_['lastY'])
    done = 'Započítané sú celé mesiace do konca %s.' % thru_gen
    cur = '%s %d' % (MONTHS_SK[R['cm'] - 1], R['cy'])
    higher = lambda o: '%s, vyššie skončil %s %d %s %d rokov' % (sk_pv(o['med']), sk_in(o['pos']), o['pos'], sk_from(o['n']), o['n'])

    def season(o):
        n = nom(o)
        t = '%s mal od roku %d priemerný výnos %s (medián %s) a vyššie skončil %s %d %s %d rokov. ' % (
            cap(n), o['first'], sk_pv(o['avg']), sk_pv(o['med']), sk_in(o['pos']), o['pos'], sk_from(o['n']), o['n'])
        if o['m'] == ba['m'] and ba['m'] != bm['m']:
            t += 'Je to najvyšší priemer zo všetkých mesiacov, najmä vďaka roku %d (%s). ' % (o['best']['y'], sk_pv(o['best']['v']))
        else:
            t += 'Najlepší %s bol v roku %d (%s). ' % (n, o['best']['y'], sk_pv(o['best']['v']))
        t += 'Najhorší bol v roku %d (%s).' % (o['worst']['y'], sk_pv(o['worst']['v']))
        if o['cur']:
            t += ' %s %d ešte neskončil a nie je započítaný.' % (cap(n), F_['cy'])
        return t + ' ' + done

    gm = sorted(Ms, key=lambda o: -abs(o['avg'] - o['med']))[0]
    gx = gm['best'] if gm['avg'] > gm['med'] else gm['worst']
    med_avg = ('Priemer sčíta výnosy daného mesiaca za všetky roky a vydelí ich počtom rokov, takže jeden extrémny rok ho môže výrazne posunúť. '
               'Medián je prostredný rok po zoradení, takže jeden odľahlý rok ho takmer nezmení. Rozdiel dobre ukazuje %s: priemer %s oproti '
               'mediánu %s, pretože v roku %d bol výnos %s. Preto táto stránka zoraďuje mesiace podľa mediánu. %s' % (
                   nom(gm), sk_pv(gm['avg']), sk_pv(gm['med']), gx['y'], sk_pv(gx['v']), done))
    usd_eur = ('Tepelná mapa ukazuje oboje. Výnos v eurách je výnos v dolároch upravený o zmenu kurzu EUR/USD za rovnaké obdobie, podľa kurzu ECB '
               'ku koncu každého mesiaca. Keď euro voči doláru posilní, výnosy v eurách vychádzajú nižšie ako v dolároch; keď oslabí, vychádzajú vyššie.')
    if F_['fx0'] and F_['fx1'] and F_['lyRet'] is not None:
        r, f0, f1 = F_['lyRet'], F_['fx0'], F_['fx1']
        usd_eur += ' V roku %d mal Bitcoin výnos %s v dolároch a %s v eurách, kým kurz EUR/USD sa zmenil o %s.' % (
            F_['ly'], sk_pv(r), sk_pv((1 + r) * f0 / f1 - 1), sk_pv(f1 / f0 - 1))
    best_extra = ', najmä vďaka roku %d (%s)' % (ba['best']['y'], sk_pv(ba['best']['v'])) if ba['m'] != bm['m'] else ''
    oct_, nov_ = Ms[9], Ms[10]
    return [
        ('Čo sú mesačné výnosy Bitcoinu?',
         'Mesačný výnos Bitcoinu je zmena ceny za jeden kalendárny mesiac, od posledného denného uzavretia predchádzajúceho mesiaca po posledné '
         'denné uzavretie daného mesiaca. Táto stránka ukazuje tento výnos pre každý mesiac od augusta 2010 v jednej tepelnej mape, v dolároch '
         'alebo eurách, s priemerom, mediánom a tým, ako často daný mesiac skončil vyššie.'),
        ('Kde nájdem mesačné výnosy Bitcoinu podľa mesiacov?',
         'V tepelnej mape na začiatku tejto stránky: jeden riadok pre každý rok od roku 2010 a jeden stĺpec pre každý mesiac, v dolároch alebo '
         'eurách, aj so štvrťročným pohľadom. Každý kalendárny mesiac má aj vlastnú stránku s výnosom za každý rok a každý rok má stránku so '
         'svojimi dvanástimi mesiacmi (v angličtine). Dáta zahŕňajú aj %s a aktualizujú sa každý deň.' % cur),
        ('Ktorý mesiac je pre Bitcoin najlepší?',
         'Podľa mediánu výnosu bol najsilnejší %s (%s). Podľa priemeru vedie %s s výnosom %s%s. %s' % (
             nom(bm), higher(bm), nom(ba), sk_pv(ba['avg']), best_extra, done)),
        ('Ktorý mesiac je pre Bitcoin najslabší?',
         'Podľa mediánu výnosu bol najslabší %s (%s). Podľa priemeru je posledný %s s výnosom %s. %s' % (
             nom(wm), higher(wm), nom(wa), sk_pv(wa['avg']), done)),
        ('Aký je priemerný výnos Bitcoinu v októbri?', season(oct_)),
        ('Je november pre Bitcoin historicky dobrý mesiac?', season(nov_) + ' Minulé výnosy nepredpovedajú budúce výnosy.'),
        ('Aký je rozdiel medzi mediánom a priemerným mesačným výnosom?', med_avg),
        ('Líšia sa výnosy v eurách od výnosov v amerických dolároch?', usd_eur),
        ('Ako často Bitcoin skončí mesiac vyššie?',
         '%s %d celých mesiacov od augusta 2010 do konca %s skončil Bitcoin vyššie %s %d (%d\u00a0%%). %s.' % (
             cap(sk_from(F_['allN'])), F_['allN'], thru_gen, sk_in(F_['allPos']), F_['allPos'], round(100 * F_['allPos'] / F_['allN']), often)),
        ('Ako sa mesačné výnosy počítajú?',
         'Od posledného denného uzavretia predchádzajúceho mesiaca po posledné denné uzavretie daného mesiaca, podľa referenčnej ceny Bitcoinu '
         'v amerických dolároch od CoinMetrics. Pohľad v eurách delí cenu kurzom EUR/USD od ECB ku koncu každého mesiaca. Prebiehajúci mesiac '
         'používa najnovšiu cenu a do priemerov sa nezapočítava.'),
        ('Ako často sa dáta aktualizujú?',
         'Každý deň. Tepelná mapa aj stránky mesiacov a rokov čítajú ten istý dátový súbor, ktorý sa denne obnovuje z CoinMetrics a ECB. '
         'Minulé výnosy nepredpovedajú budúce výnosy. Toto nie je investičné odporúčanie.'),
    ]


def build_hub_sk(R, bw):
    """The Slovak heatmap page: title, meta and the lead from the same tiles (2026-11-17), plus the FAQ
    (visible and FAQPage) with the same questions as the English hub (2026-11-30)."""
    s = open(HUB_SRC_SK, encoding='utf-8').read()
    title = 'Mesačné výnosy Bitcoinu podľa mesiacov %s–%d | Virtuse' % (R['firstMonth'][:4], R['cy'])
    assert len(title) <= 60, title
    nb = lambda m: MONTHS_SK[MONTHS_EN.index(m)]
    thru = '%s %d' % (MONTHS_SK[R['cm'] - 1], R['cy'])
    thru_gen = '%s %d' % (MONTHS_SK_GEN[R['cm'] - 1], R['cy'])
    desc = ('Mesačné výnosy Bitcoinu od roku %s v tepelnej mape, v dolároch aj eurách, vrátane %s. '
            'Podľa mediánu vedie %s (%s). Aktualizované denne.' % (R['firstMonth'][:4], thru_gen, nb(bw['best'][1]), sk_pct(bw['best'][2])))
    assert 120 <= len(desc) <= 160, (len(desc), desc)
    lead = ('Mesačné výnosy Bitcoinu od augusta 2010 v jednej tepelnej mape: výnos každého mesiaca od posledného uzavretia '
            'predchádzajúceho mesiaca, v dolároch alebo eurách, s priemerom a mediánom pre každý mesiac. Podľa mediánu bol '
            'najsilnejší %s (%s) a najslabší %s (%s). Dáta zahŕňajú aj %s a aktualizujú sa každý deň.' % (
                nb(bw['best'][1]), sk_pct(bw['best'][2]), nb(bw['worst'][1]), sk_pct(bw['worst'][2]), thru))
    s, n = re.subn(r'<title>[^<]*</title>', '<title>%s</title>' % esc(title, False), s, count=1)
    assert n == 1
    for attr, prop in (('property', 'og:title'), ('name', 'twitter:title')):
        s, n = re.subn(r'(<meta %s="%s" content=")[^"]*' % (attr, prop), lambda m: m.group(1) + esc(title), s, count=1)
        assert n == 1, prop
    for attr, name in (('name', 'description'), ('property', 'og:description'), ('name', 'twitter:description')):
        s, n = re.subn(r'(<meta %s="%s" content=")[^"]*' % (attr, name), lambda m: m.group(1) + esc(desc), s, count=1)
        assert n == 1, name
    s, n = re.subn(r'<p class="hero-desc">.*?</p>', lambda m: '<p class="hero-desc">%s</p>' % esc(lead, False), s, count=1, flags=re.S)
    assert n == 1, 'sk hero-desc'
    faq = faq_sk(R)
    for q, a in faq:
        if '\u2014' in q + a or '{' in q + a or '%' in (q + a).replace('\u00a0%', ''):
            sys.exit('sk FAQ: em dash, placeholder or %% without a space: ' + q)
    ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'inLanguage': 'sk',
          'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in faq]}
    block = '<!-- BTC-RETURNS-LD:START -->\n<script type="application/ld+json">%s</script>\n<!-- BTC-RETURNS-LD:END -->\n' % json.dumps(ld, ensure_ascii=False, indent=2)
    s = re.sub(r'<!-- BTC-RETURNS-LD:START -->.*?<!-- BTC-RETURNS-LD:END -->\n', '', s, flags=re.S)
    s = s.replace('</head>', block + '</head>', 1)
    items = '\n    '.join('<details%s><summary>%s</summary><p>%s</p></details>' % (' open' if i == 0 else '', esc(q, False), esc(a, False))
                          for i, (q, a) in enumerate(faq))
    sec = ('<!-- BTC-RETURNS-FAQ:START -->\n  <section id="faq" class="qa">\n'
           '    <div class="sec-head one"><div class="sec-copy"><h2>Otázky <span>a odpovede</span></h2></div></div>\n'
           '    %s\n  </section>\n<!-- BTC-RETURNS-FAQ:END -->\n' % items)
    s = re.sub(r'<!-- BTC-RETURNS-FAQ:START -->.*?<!-- BTC-RETURNS-FAQ:END -->\n', '', s, flags=re.S)
    s, n = re.subn(r'(<!-- V2:AFTER-LEGACY -->\n)', lambda m: m.group(1) + sec, s, count=1)
    assert n == 1, 'sk V2 slot'
    s, n = re.subn(r'<section id="related">.*?</section>', lambda m: related_sk(HUB_RELATED_SK), s, count=1, flags=re.S)
    assert n == 1, 'sk related'
    open(HUB_SRC_SK, 'w', encoding='utf-8').write(s)
    build_legacy_hub('sk')
    print('%-48s (sk) title, meta, lead and FAQ' % ('sk/' + HUB))


def build_hub_de_title(R):
    """The German heatmap page: only title, og:title and twitter:title, with the year range from the data
    (2026-11-30). The three tags are set in the legacy source and in the built page alike, without running
    build_legacy for German (that would bring the homepage chrome drift into the page). No German FAQ yet:
    it needs German copy with a native check (follow-up)."""
    title = 'Monatliche Bitcoin-Renditen nach Monat %s–%d | Virtuse' % (R['firstMonth'][:4], R['cy'])
    assert len(title) <= 60, title
    for path in (os.path.join(TOOLS, 'legacy', 'src', 'de', HUB), os.path.join(SITE, 'de', HUB)):
        s = open(path, encoding='utf-8').read()
        s, n = re.subn(r'<title>[^<]*</title>', '<title>%s</title>' % esc(title, False), s, count=1)
        assert n == 1, path
        for attr, prop in (('property', 'og:title'), ('name', 'twitter:title')):
            s, n = re.subn(r'(<meta %s="%s" content=")[^"]*' % (attr, prop), lambda m: m.group(1) + esc(title), s, count=1)
            assert n == 1, (path, prop)
        open(path, 'w', encoding='utf-8').write(s)
    print('%-48s (de) title' % ('de/' + HUB))


# ---------------------------------------------------------------- sitemap
def sitemap(urls):
    sys.path.insert(0, os.path.join(REPO, 'seo-ops'))
    from sitemap_lastmod import lastmod_for
    sm = os.path.join(SITE, 'sitemap.xml')
    s = open(sm, encoding='utf-8').read()
    today = datetime.date.today().isoformat()
    old = re.search(r'<!-- BTC-RETURNS:START -->.*?<!-- BTC-RETURNS:END -->\n', s, re.S)
    prev = dict(re.findall(r'<loc>([^<]+)</loc>\n    <lastmod>([^<]+)</lastmod>', old.group(0))) if old else {}
    def lastmod(rel, loc, keep):
        # A page this build changed: its content date (today when the text changed). An unchanged
        # page keeps its lastmod, so a shallow checkout (GitHub Action) cannot move it.
        changed = subprocess.run(['git', 'status', '--porcelain', '--', os.path.join(SITE, rel)], cwd=REPO,
                                 capture_output=True, text=True).stdout.strip()
        if changed:
            d = lastmod_for(rel)
            if d == today or not keep:
                return d or today
        return keep or lastmod_for(rel) or today
    rows = ['<!-- BTC-RETURNS:START -->']
    for u, freq in urls:
        loc = ORIGIN + u
        rows.append('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>%s</changefreq>\n    <priority>0.5</priority>\n  </url>' % (
            loc, lastmod(u.strip('/') + '/index.html', loc, prev.get(loc)), freq))
    rows.append('<!-- BTC-RETURNS:END -->\n')
    block = '\n'.join(rows)
    n = s[:old.start()] + block + s[old.end():] if old else s.replace('<!-- TOOLS:START -->', block + '<!-- TOOLS:START -->', 1)
    # the heatmap page's own entry (main list): lastmod from its content history
    hub_loc = ORIGIN + '/' + HUB
    cur = re.search(r'<loc>%s</loc>\n    <lastmod>([^<]+)' % re.escape(hub_loc), n)
    lm = lastmod(HUB, hub_loc, cur.group(1) if cur else None)
    n = re.sub(r'(<loc>%s</loc>\n    <lastmod>)[^<]+' % re.escape(hub_loc), lambda m: m.group(1) + lm, n, count=1)
    if n != s:
        open(sm, 'w', encoding='utf-8').write(n)
        print('updated sitemap.xml')


def main():
    R = render()
    thru = '%d-%02d' % (R['lastY'], R['lastM'])
    # A new year gets its page with its first daily close, a day or more after December closed.
    new_year = [Y['y'] for Y in R['years'] if not os.path.exists(os.path.join(SITE, 'bitcoin-returns', str(Y['y']), 'index.html'))]
    if '--monthly' in sys.argv and not new_year and os.path.exists(STATE) and json.load(open(STATE)).get('thru') == thru:
        print('no month closed since the last build (%s): nothing to do' % thru)
        return
    urls = []
    for m in range(1, 13):
        r = build_month(R, m)
        if r and r[1]:
            urls.append((r[0], 'monthly'))
    for Y in R['years']:
        r = build_year(R, Y)
        if r[1]:
            urls.append((r[0], 'daily' if Y['ytd'] else 'yearly'))
    build_stub()
    build_hub(R)
    sitemap(urls)
    json.dump({'thru': thru, 'asOf': R['asOf']}, open(STATE, 'w'))
    print('%d indexable pages, complete months through %s, data as of %s' % (len(urls), thru, R['asOf']))


if __name__ == '__main__':
    main()
