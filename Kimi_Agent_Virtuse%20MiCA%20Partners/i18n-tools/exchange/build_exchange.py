#!/usr/bin/env python3
"""Build "What happened to Virtuse Exchange" (virtuse-exchange.html, EN + SK).

usage: python3 build_exchange.py [--check]

Why the page exists: old profiles (LinkedIn, X, CoinMarketCap, Crunchbase, Cryptowisser) still
call Virtuse an exchange. This page is the one source to point them, Google and AI tools to.
Head, nav, footer and scripts come from operator.html / sk/operator.html, so re-run it after a
nav or footer change there. Texts: en.json, sk.json. The years are the ones on About.
"""
import html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
SITE = os.path.dirname(TOOLS)
O = 'https://virtuse.com'
PAGE = 'virtuse-exchange.html'
P = {'en': '/', 'sk': '/sk/'}
e = html.escape


def one(pat, new, h, what, count=1):
    h, n = re.subn(pat, lambda m: new(m) if callable(new) else new, h, flags=re.S)
    if n != count:
        sys.exit('%s: expected %d, found %d' % (what, count, n))
    return h


def org(L):
    """Same Organization as the homepage of that language."""
    h = open(os.path.join(SITE, '' if L == 'en' else L, 'index.html'), encoding='utf-8').read()
    for m in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', h, re.S):
        d = json.loads(m)
        for x in d.get('@graph', [d]):
            if x.get('@type') == 'Organization':
                return x
    sys.exit('%s: homepage Organization not found' % L)


def build(L):
    t = json.load(open(os.path.join(HERE, L + '.json'), encoding='utf-8'))
    src = os.path.join(SITE, '' if L == 'en' else L, 'operator.html')
    h = open(src, encoding='utf-8', newline='').read()
    url = O + P[L] + PAGE
    title, desc, name = e(t['title']), e(t['description']), e(t['og_title'])
    h = one(r'<title>.*?</title>', '<title>%s</title>' % title, h, 'title')
    for attr, val in [('name="description"', desc), ('property="og:title"', name), ('property="og:description"', desc),
                      ('property="og:url"', url), ('property="og:image:alt"', name), ('name="twitter:title"', name),
                      ('name="twitter:description"', desc), ('name="twitter:image:alt"', name)]:
        h = one(r'<meta %s content="[^"]*">' % re.escape(attr), '<meta %s content="%s">' % (attr, val), h, attr)
    h = one(r'<link rel="canonical"[^>]*>', '<link rel="canonical" href="%s">' % url, h, 'canonical')
    h = one(r'(?:<link rel="alternate" hreflang="[^"]*" href="[^"]*">\s*)+',
            ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (a, O + P[b] + PAGE)
                    for a, b in [('en', 'en'), ('sk', 'sk'), ('x-default', 'en')]), h, 'hreflang')
    # language menu + footer languages: this page exists in EN and SK, other languages go to their homepage
    menu = lambda m: re.sub(r'href="/(?:(\w\w)/)?operator\.html"', lambda k: 'href="%s"' % (
        '/' + PAGE if not k.group(1) else '/sk/' + PAGE if k.group(1) == 'sk' else '/%s/' % k.group(1)), m.group(0))
    h = re.sub(r'<div class="lang-menu-panel".*?</div>', menu, h, flags=re.S)
    h = re.sub(r'<nav class="footer-langs".*?</nav>', menu, h, flags=re.S)
    h = re.sub(r'<div class="lang-switch".*?</div>', menu, h, flags=re.S)
    qa = t['faq']
    graph = [org(L),
             {'@type': 'WebPage', '@id': url, 'url': url, 'name': t['og_title'], 'description': t['description'],
              'inLanguage': L, 'dateModified': t['date'], 'about': {'@id': O + '/#org'}},
             {'@type': 'BreadcrumbList', 'itemListElement': [
                 {'@type': 'ListItem', 'position': 1, 'name': t['home'], 'item': O + P[L]},
                 {'@type': 'ListItem', 'position': 2, 'name': t['crumb'], 'item': url}]},
             {'@type': 'FAQPage', 'mainEntity': [
                 {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in qa]}]
    h = one(r'<script type="application/ld\+json">.*?</script>', '<script type="application/ld+json">%s</script>' % json.dumps(
        {'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, indent=2), h, 'json-ld')
    link = lambda s: s.replace('info@virtuse.com', '<a href="mailto:info@virtuse.com">info@virtuse.com</a>')
    head = lambda a, b: '<div class="sec-head one"><div class="sec-copy"><h2>%s <span>%s</span></h2></div></div>' % (e(a), e(b))
    main = '''<main class="wrap acc acc-indigo" id="top">

  <!-- 1. HERO -->
  <div class="buy-hero2 pf-hero">
    <div class="eyebrow"><i></i>%s</div>
    <h1>%s <span class="h1-grey">%s</span></h1>
    <p class="sp-lead">%s</p>
  </div>

  <!-- 2. TIMELINE -->
  <section id="timeline">
    %s
    <dl class="lg-card">
%s
    </dl>
  </section>

  <!-- 3. QUESTIONS -->
  <section id="questions">
    %s
    <dl class="lg-card">
%s
    </dl>
  </section>

  <!-- 4. LINKS -->
  <section id="more">
    %s
    <nav class="lg-links" aria-label="%s">%s</nav>
    <p class="lg-updated">%s</p>
  </section>

''' % (e(t['eyebrow']), e(t['h1']), e(t['h1_grey']), e(t['lead']), head(*t['h_time']),
       '\n'.join('      <div class="lg-row"><dt>%s</dt><dd>%s</dd></div>' % (e(a), e(b)) for a, b in t['timeline']),
       head(*t['h_faq']),
       '\n'.join('      <div class="lg-row"><dt>%s</dt><dd>%s</dd></div>' % (e(a), link(e(b))) for a, b in qa),
       head(*t['h_more']), e(' '.join(t['h_more'])),
       ''.join('<a href="%s">%s</a>' % (P[L] + a, e(b)) for a, b in t['links']), e(t['updated']))
    h = one(r'<main class="wrap acc acc-indigo" id="top">.*?(?=\s*<footer class="footer-main">)', main.rstrip('\n') + '\n', h, 'main')
    for bad in re.findall(r'(?:canonical|og:url)[^>]*operator\.html', h):
        sys.exit('%s: leftover %s' % (L, bad))
    return os.path.join(SITE, '' if L == 'en' else L, PAGE), h


if __name__ == '__main__':
    stale = 0
    for L in P:
        out, h = build(L)
        old = open(out, encoding='utf-8', newline='').read() if os.path.exists(out) else None
        if old == h:
            print(L, 'unchanged'); continue
        stale += 1
        if '--check' in sys.argv:
            print(L, 'STALE'); continue
        open(out, 'w', encoding='utf-8', newline='').write(h); print(L, 'written')
    sys.exit(1 if stale and '--check' in sys.argv else 0)
