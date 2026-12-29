#!/usr/bin/env python3
"""The one Virtuse Brief signup form of the chart, tool and tax pages (2026-12-29).

usage: python3 i18n-tools/brief_signup.py             put the form on the pages already built (main set)
       python3 i18n-tools/brief_signup.py --december  the 12 chart pages added in December 2026
       python3 i18n-tools/brief_signup.py --check     both sets + tax guides + stories: exit 1 when a page is off
       python3 i18n-tools/brief_signup.py --export    write seo-build/data/brief-signup.json (seo_chrome.py does it too)

place(html, page_path) runs inside v2common.finalize(), so a rebuild of an in-scope page ends
up with the same markup as this script: the form directly under the main chart, table or result
(ANCHOR), and #brief at the bottom as an editorial card without a form. Pages that are not in
FAMILY keep the old #brief card with its form: nothing changes for them.

Texts: data/brief_signup.json (10 languages). article.js carries its own copy of the story texts.
Behaviour: /brief-signup.js. Styles: /brief-signup.css. Bump V after changing either file (they are
cached for a year), then run this script, seo-build and stories-build/hubs.mjs.
"""
import html as html_mod, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
SEO_DATA = os.path.join(os.path.dirname(SITE), 'seo-build', 'data')
V = '1'
LANGS = ['en', 'sk', 'cs', 'de', 'fr', 'es', 'pl', 'hu', 'uk', 'ru']
T = json.load(open(os.path.join(HERE, 'data', 'brief_signup.json'), encoding='utf-8'))

# page -> regex; the form goes right after its first match
CHART = r'<section class="chart-section">.*?</section>'
TABLE = r'<section class="ar-section">.*?</section>'
CHART_V2 = r'<section id="chart">.*?</section>'
MAIN = {
    'fear-greed.html': CHART,
    'ma-200w.html': CHART,
    'btc-monthly-returns.html': TABLE,
    'asset-returns.html': TABLE,
    'retirement-calculator.html': r'<div class="rc-cfo" id="rc-cfo">.*?</div>',            # result boxes, CFO card, then the form
    'concierge.html': r'<div class="pf-app" id="finder">.*?<p class="pf-disc">.*?</p>\s*</div>',
    'bitcoin-vs-gold.html': r'<section id="returns">.*?</section>',
}
DECEMBER = {p + '.html': CHART_V2 for p in (
    'realized-price', 'bear-markets', 'quarterly-returns', 'mvrv-z-score', 'us-etf-average-price', 'days-since-ath',
    'equities-correlation', 'ma-50-200d', 'ma-50w', 'rsi', 'sharpe-ratio', 'us-m2')}
ANCHOR = {**MAIN, **DECEMBER}

START, END = '<!-- brief-signup:start -->', '<!-- brief-signup:end -->'
BLOCK_RE = re.compile(r'\n[ \t]*' + re.escape(START) + r'.*?' + re.escape(END), re.S)
CTA_RE = re.compile(r'\s*<!-- brief-d-cta:start -->.*?<!-- brief-d-cta:end -->', re.S)
BRIEF_RE = re.compile(r'<section id="brief">.*?</section>', re.S)
HEAD = '<link rel="stylesheet" href="/brief-signup.css?v=%s">\n<script src="/brief-signup.js?v=%s" defer></script>\n' % (V, V)
HEAD_RE = re.compile(r'<link rel="stylesheet" href="/brief-signup\.css[^>]*>\n<script src="/brief-signup\.js[^>]*></script>\n')


def esc(s):
    return html_mod.escape(s, quote=True)


def news_url(L):
    return '/%snews.html?utm_source=brief&amp;utm_medium=landing' % ('sk/' if L == 'sk' else '')


def widget(L, family, source):
    t = T[L]
    return '''{start}
  <aside class="bsu" aria-labelledby="bsuTitle">
    <div class="bsu-in">
      <div>
        <h2 class="bsu-h" id="bsuTitle">{h}</h2>
        <p class="bsu-p">{claim} {topics}</p>
      </div>
      <div>
        <form class="bsu-form" data-brief-form data-source="{source}" novalidate>
          <label class="bsu-sr" for="bsuEmail">{email}</label>
          <input id="bsuEmail" name="email" type="email" placeholder="{email}" autocomplete="email" required aria-describedby="bsuMsg">
          <input class="bsu-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="bsu-btn" type="submit">{btn}</button>
          <p class="bsu-msg" id="bsuMsg" data-brief-msg aria-live="polite"></p>
        </form>
        <p class="bsu-fine">{fine}</p>
        <a class="bsu-more" href="{news}">{more}</a>
      </div>
    </div>
  </aside>
  {end}'''.format(start=START, end=END, source=source, news=news_url(L), h=esc(t['h'][family]),
                  **{k: esc(t[k]) for k in ('claim', 'topics', 'email', 'btn', 'fine', 'more')})


def editorial(L, block):
    """#brief without its form: the latest issue, the BTC/EUR line and the link to all issues stay."""
    t = T[L]
    block = CTA_RE.sub('', block)
    block = re.sub(r'(<div class="sec-copy"><h2>)[^<]*<span>[^<]*(</span></h2>)',
                   lambda m: '%sVirtuse Brief. <span>%s%s' % (m.group(1), esc(t['claim']), m.group(2)), block, count=1)
    link = re.search(r'<div class="fine">.*?(<a href=.*?</a>)</div>', block, re.S)
    if not link:
        raise SystemExit('brief_signup: no link to all issues in #brief (%s)' % L)
    new, n = re.subn(r'\n[ \t]*<h3>[^\n]*</h3>\n[ \t]*<p>[^\n]*</p>\n[ \t]*<form class="brief-form".*?<div class="fine">.*?</div>',
                     lambda m: '\n        <p>%s</p>\n        <div class="fine">%s</div>' % (esc(t['topics']), link.group(1)), block, count=1, flags=re.S)
    if n != 1:
        raise SystemExit('brief_signup: old form not found in #brief (%s)' % L)
    return new


def lang_of(page_path):
    d = os.path.basename(os.path.dirname(os.path.abspath(page_path)))
    return d if d in LANGS else 'en'


def place(html, page_path, pages=ANCHOR):
    """Idempotent. Out-of-scope pages come back unchanged."""
    page = os.path.basename(page_path)
    parent = os.path.dirname(os.path.abspath(page_path))
    if page not in pages or not (parent == SITE or os.path.dirname(parent) == SITE):
        return html
    L = lang_of(page_path)
    m = BRIEF_RE.search(html)
    if not m:
        raise SystemExit('brief_signup: no #brief in ' + page_path)
    old = re.search(r'\bid="briefForm"[^>]*data-source="([^"]+)"', m.group(0))
    if old:
        source = old.group(1)
        html = html[:m.start()] + editorial(L, m.group(0)) + html[m.end():]
    else:
        source = re.search(r'<form class="bsu-form"[^>]*data-source="([^"]+)"', html).group(1)
    html = BLOCK_RE.sub('', html)
    family = page[:-5] if page[:-5] in T[L]['h'] else 'generic'
    html, n = re.subn('(' + pages[page] + ')', lambda k: k.group(1) + '\n  ' + widget(L, family, source), html, count=1, flags=re.S)
    if n != 1:
        raise SystemExit('brief_signup: place for the form not found in ' + page_path)
    html = HEAD_RE.sub('', html)
    return html.replace('</head>', HEAD + '</head>', 1)


def files(pages):
    for p in pages:
        for L in LANGS:
            f = os.path.join(SITE, '' if L == 'en' else L, p)
            if os.path.exists(f):
                yield f


def export():
    """Tax guides are rendered by seo-build (Node): give it the same form and the card without a form."""
    chrome = json.load(open(os.path.join(SEO_DATA, 'chrome-v2.json'), encoding='utf-8'))
    out = {'_note': 'written by i18n-tools/brief_signup.py --export', '_head': HEAD.rstrip('\n')}
    for L in LANGS:
        out[L] = {'form': widget(L, 'tax', 'seo_page'), 'brief': editorial(L, chrome[L]['brief'])}
    with open(os.path.join(SEO_DATA, 'brief-signup.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write('\n')


def check():
    """One shared form per page (three on a story, two on a story list), no old form, unique ids, right language."""
    tracked = subprocess.run(['git', 'ls-files', '*.html'], cwd=SITE, capture_output=True, text=True, check=True).stdout.split('\n')
    tax = re.compile(r'^(bitcoin-tax|../bitcoin-(steuern|dane|podatki|adozas|podatky|nalogi|fiscalite|impuestos))/')
    story = re.compile(r'^(?:(?:sk|ru)/)?stories/.*index\.html$')
    tool = {os.path.relpath(f, SITE) for f in files(ANCHOR)}
    bad, n = [], {'tool': 0, 'tax': 0, 'story': 0, 'list': 0}
    js = open(os.path.join(SITE, 'article.js'), encoding='utf-8').read()
    for f in tracked:
        if not (f in tool or tax.match(f) or story.match(f) or f == 'article.html'):
            continue
        s = open(os.path.join(SITE, f), encoding='utf-8').read()
        L = (re.search(r'<html lang="([a-z]{2})', s) or [0, 'en'])[1]
        hub = story.match(f) and 'id="articleBody"' not in s
        kind = 'tool' if f in tool else 'tax' if tax.match(f) else 'list' if hub else 'story'
        n[kind] += 1
        want = {'tool': 1, 'tax': 1, 'story': 3, 'list': 2}[kind]

        def err(x):
            bad.append('%s: %s' % (f, x))
        forms = len(re.findall(r'<form\b[^>]*data-brief-form', s))
        if forms != want:
            err('%d shared forms (want %d)' % (forms, want))
        for x in ('id="briefForm"', 'id="subscribeForm"', 'id="footerForm"', 'id="newsletterForm"', 'brief-d-cta', 'utm_campaign=brief_d'):
            if x in s:
                err('still has ' + x)
        if kind == 'story' and '>%s</span></h2>' % esc(T[L]['h']['generic']) not in s:
            err('end-of-story headline is not in the page language')
        if s.count(esc(T[L]['fine'])) != want:
            err('disclaimer %d times (want %d)' % (s.count(esc(T[L]['fine'])), want))
        if s.count('/brief-signup.js?v=%s"' % V) != 1 or s.count('/brief-signup.css?v=%s"' % V) != 1:
            err('needs brief-signup.js and .css ?v=%s once' % V)
        markup = re.sub(r'<script\b.*?</script>', '', s, flags=re.S)
        ids = re.findall(r'\sid="([^"]+)"', markup)
        dup = sorted({i for i in ids if ids.count(i) > 1 and re.match(r'bsu|brief', i)})
        if dup:
            err('duplicate ids ' + ', '.join(dup))
        head = s[:s.index('</head>')]
        if s.count('GTM-KXX4Q6WH') != 1 or 'GTM-KXX4Q6WH' not in head or 'GTM-M4C5VRD' in s:
            err('GTM block')
        elif not 0 <= s.find('<!-- vb-consent -->') < s.find('GTM-KXX4Q6WH'):
            err('consent snippet is not before GTM')
        if kind == 'story':
            order = [s.find(x) for x in ('id="sources"', '<!-- brief-cta:start -->', 'class="author-box"', '<!-- cfo-end:start -->', '<!-- cfo-end:end -->', 'class="back-row"')]
            if -1 in order or order != sorted(order) or s.count('<!-- brief-cta:start -->') != 1:
                err('end-of-story order')
    for L in LANGS:
        for k, v in (('bsuBtn', T[L]['btn']), ('bsuFine', T[L]['fine']), ('bsuEmail', T[L]['email']), ('bsuMore', T[L]['more']),
                     ('bsuClaim', T[L]['claim']), ('bsuStory', T[L]['h']['generic'])):
            if json.dumps(v, ensure_ascii=False)[1:-1].replace("'", "\\'") not in js:
                bad.append('article.js: %s.%s differs from data/brief_signup.json' % (L, k))
    for b in bad[:60]:
        print(b)
    print('%d problem(s); pages: %s' % (len(bad), n))
    return 1 if bad else 0


if __name__ == '__main__':
    if '--check' in sys.argv:
        sys.exit(check())
    if '--export' in sys.argv:
        export()
        sys.exit(0)
    k = 0
    for f in files(DECEMBER if '--december' in sys.argv else MAIN):
        s = open(f, encoding='utf-8', newline='').read()
        t = place(s, f)
        if t != s:
            open(f, 'w', encoding='utf-8', newline='').write(t)
            k += 1
    print('brief_signup: %d page(s) changed' % k)
