#!/usr/bin/env python3
"""One line with a link to Virtuse CFO under the most visited charts and on the tax hubs (2026-12-30).

usage: python3 i18n-tools/cfo_link.py            put it on the chart pages already built
       python3 i18n-tools/cfo_link.py --check    exit 1 when a chart page is without it or differs
       python3 i18n-tools/cfo_link.py --export   write seo-build/data/cfo-link.json (tax pages, Node)

place(html, page_path) runs inside v2common.finalize(), after brief_signup.place(), so a rebuild
keeps the line: right after the Brief form, or right after the chart where there is no form.
The form stays directly under the chart: brief_signup.py puts it there on every run.
Texts: data/cfo_link.json (10 languages): what the app shows, no advice and no judgement (Rules 9).
Clicks: data-cta="sophie_..." is what the GTM trigger "Click - Virtuse CFO landing CTA" counts as
cta_click, so no utm_* in the link.
"""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
T = json.load(open(os.path.join(HERE, 'data', 'cfo_link.json'), encoding='utf-8'))
LANGS = list(T)
START, END = '<!-- cfo-link:start -->', '<!-- cfo-link:end -->'
BLOCK_RE = re.compile(r'\n[ \t]*' + re.escape(START) + r'.*?' + re.escape(END), re.S)
SIGNUP = '<!-- brief-signup:end -->'
PAGES = ('ma-200w.html', 'rainbow-chart.html', 'btc-monthly-returns.html', 'fear-greed.html', 'bitcoin-vs-gold.html',
         'realized-price.html', 'asset-returns.html')
CSS = ('<style>.cfo-link{display:flex;align-items:center;justify-content:space-between;gap:14px 24px;flex-wrap:wrap;margin:24px 0;padding:16px 20px;'
       'border:1px solid rgba(255,255,255,.12);border-radius:16px;background:#141414;color:#e6edf3}'
       '.cfo-link p{margin:0;flex:1 1 300px;font-size:15px;line-height:1.55;color:#e6edf3}'
       '.cfo-link a{display:inline-flex;align-items:center;min-height:44px;font-size:15px;font-weight:600;color:#e6edf3;text-decoration:underline;text-underline-offset:4px}</style>')


def url(L):
    return '/sophie-cfo.html' if L == 'en' else '/%s/cfo.html' % L


def block(L, where):
    text, label = T[L]
    return '%s\n  <aside class="cfo-link" aria-label="Virtuse CFO"><p>%s</p><a href="%s" data-cta="sophie_%s">%s →</a>%s</aside>\n  %s' % (
        START, text, url(L), where, label, CSS, END)


def place(html, page_path):
    page = os.path.basename(page_path)
    d = os.path.dirname(os.path.abspath(page_path))
    if page not in PAGES or not (d == SITE or (os.path.dirname(d) == SITE and os.path.basename(d) in LANGS)):
        return html
    L = 'en' if d == SITE else os.path.basename(d)
    html = BLOCK_RE.sub('', html)
    b = block(L, 'chart_' + page[:-5].replace('-', '_'))
    if SIGNUP in html:
        return html.replace(SIGNUP, SIGNUP + '\n  ' + b, 1)
    html, n = re.subn(r'<section class="chart-section">.*?</section>', lambda m: m.group(0) + '\n  ' + b, html, count=1, flags=re.S)
    if n != 1:
        raise SystemExit('cfo_link: no place on ' + page_path)
    return html


def main():
    if '--export' in sys.argv:
        out = {'_note': 'written by i18n-tools/cfo_link.py --export'}
        out.update({L: block(L, 'tax_guide') for L in LANGS})
        with open(os.path.join(os.path.dirname(SITE), 'seo-build', 'data', 'cfo-link.json'), 'w', encoding='utf-8') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
            f.write('\n')
        return
    check, bad, n = '--check' in sys.argv, 0, 0
    for p in PAGES:
        for L in LANGS:
            f = os.path.join(SITE, '' if L == 'en' else L, p)
            if not os.path.exists(f):
                continue
            n += 1
            s = open(f, encoding='utf-8', newline='').read()
            t = place(s, f)
            if t != s:
                bad += 1
                if check:
                    print('would change', os.path.relpath(f, SITE))
                else:
                    open(f, 'w', encoding='utf-8', newline='').write(t)
    print('cfo_link: %d of %d page(s) %s' % (bad, n, 'need a change' if check else 'changed'))
    if check and bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
