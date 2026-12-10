"""Builds the Sophie CFO landing page in 10 languages from the homepages.

Run from the site folder:  python3 i18n-tools/sophie/build.py . i18n-tools/sophie
English: sophie-cfo.html. Other languages: <lang>/cfo.html (<lang>/sophie-cfo.html redirects there), from
body.<lang>.html + meta.<lang>.json (a language without those files is skipped).
"""
import re, sys, os, json
site, sp = sys.argv[1], sys.argv[2]
css = open(sp+'/style.css', encoding='utf-8').read()
LANGS = ['sk','cs','de','pl','hu','fr','es','uk','ru']
EN_META = {'title': 'Sophie CFO: your wealth in one place | Virtuse',
  'description': 'Sophie CFO puts your Bitcoin, stocks, property, cash and debts in one picture, calculated on your device. Free to start, no account. AI answers from €9/month.',
  'nav_desc': 'Your wealth in one place, calculated on your device', 'nav_open': 'Open Sophie', 'badge_new': 'New', 'app_lang_note': ''}
TOGGLE = """<script>
(function () {
  var btns = document.querySelectorAll('.sf-toggle button');
  btns.forEach(function (b) { b.addEventListener('click', function () {
    var p = b.dataset.period;
    btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    document.querySelectorAll('.sf-plans [data-month]').forEach(function (el) { el.textContent = el.dataset[p]; });
  }); });
})();
</script>
"""
PAUSE = """<script>
(function () {
  var b = document.querySelector('.sf-pause'), p = document.querySelector('.sf-pills');
  if (!b || !p) return;
  b.addEventListener('click', function () {
    var on = p.classList.toggle('is-paused');
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? b.dataset.play : b.dataset.pause;
  });
})();
</script>
"""
TABS = """<script>
(function () {
  var tabs = [].slice.call(document.querySelectorAll('.sf-app-tabs [role=tab]'));
  function pick(t, focus) {
    tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') pick(tabs[(i + 1) % tabs.length], true);
      if (e.key === 'ArrowLeft') pick(tabs[(i + tabs.length - 1) % tabs.length], true);
    });
  });
})();
</script>
"""
CUBE = [
  ("color: 0x26272c, metalness: 0.9, roughness: 0.4", "color: 0x3e4c5c, metalness: 0.88, roughness: 0.38"),
  ("color: 0x26272d, metalness: 0.75, roughness: 0.5", "color: 0x282a30, metalness: 0.75, roughness: 0.5"),
  ("color: 0x1a1b20, roughness: 0.55", "color: 0x1b1d22, roughness: 0.55"),
  ("new THREE.DirectionalLight(0xffffff, 0.48)", "new THREE.DirectionalLight(0xa9d2f0, 0.75)"),
]
STUB = """<!DOCTYPE html>
<html lang="%(l)s">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex, follow">
<title>Sophie CFO | Virtuse</title>
<meta http-equiv="refresh" content="0; url=/%(l)s/cfo.html">
<script>location.replace('/%(l)s/cfo.html' + location.search + location.hash);</script>
</head>
<body><p><a href="/%(l)s/cfo.html">Sophie CFO</a></p></body>
</html>
"""
LOCAL_PAGES = ['privacy-policy.html', 'terms-and-conditions.html', 'withdrawal.html', 'operator.html']

def esc(v): return v.replace('&', '&amp;').replace('"', '&quot;')

import html as _html, datetime as _dt
def _text(x): return re.sub(r'\s+', ' ', _html.unescape(re.sub(r'<[^>]+>', '', x))).strip()

def ld(lang, meta, body, url):
    """JSON-LD for this page: the app with its three prices, the FAQ shown on the page, and a breadcrumb."""
    faq = re.search(r'<section id="faq".*?</section>', body, re.S); assert faq, lang
    qa = re.findall(r'<details[^>]*><summary>(.*?)</summary>(.*?)</details>', faq.group(0), re.S); assert len(qa) >= 5, (lang, len(qa))
    home = 'https://virtuse.com/' if lang == 'en' else 'https://virtuse.com/%s/' % lang
    day = os.environ.get('SOPHIE_DATE') or _dt.date.today().isoformat()
    def offer(name, price, unit=None):
        o = {'@type': 'Offer', 'name': name, 'price': price, 'priceCurrency': 'EUR'}
        if unit: o['priceSpecification'] = {'@type': 'UnitPriceSpecification', 'price': price, 'priceCurrency': 'EUR', 'unitCode': unit, 'valueAddedTaxIncluded': True}
        return o
    g = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Organization', '@id': 'https://virtuse.com/#org', 'name': 'Virtuse', 'legalName': 'Virtuse Wealth Management, a.s.', 'url': 'https://virtuse.com/', 'logo': 'https://virtuse.com/email-virtuse-v-mark.png',
         'address': {'@type': 'PostalAddress', 'streetAddress': 'Borinka 65', 'postalCode': '900 32', 'addressLocality': 'Borinka', 'addressCountry': 'SK'}, 'vatID': 'SK2022293042', 'taxID': '36709042'},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Virtuse', 'item': home},
            {'@type': 'ListItem', 'position': 2, 'name': 'Sophie CFO', 'item': url(lang)}]},
        {'@type': 'WebApplication', 'name': 'Sophie CFO', 'url': url(lang), 'description': meta['description'], 'inLanguage': lang,
         'applicationCategory': 'FinanceApplication', 'operatingSystem': 'Web', 'isAccessibleForFree': True,
         'offers': [offer('Free', '0'), offer('Pro, monthly', '9', 'MON'), offer('Pro, yearly', '90', 'ANN')],
         'publisher': {'@id': 'https://virtuse.com/#org'}, 'dateModified': day},
        {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': _text(q), 'acceptedAnswer': {'@type': 'Answer', 'text': _text(a)}} for q, a in qa]},
    ]}
    return '<script type="application/ld+json" id="sophie-ld">\n' + json.dumps(g, ensure_ascii=False, indent=2).replace('</', '<\\/') + '\n</script>\n'

def build(lang):
    en = lang == 'en'
    pre = '' if en else '../'
    own = 'sophie-cfo.html' if en else 'cfo.html'
    if en:
        meta, body = EN_META, open(sp+'/body.html', encoding='utf-8').read()
    else:
        bp, mp = sp+'/body.%s.html' % lang, sp+'/meta.%s.json' % lang
        if not (os.path.exists(bp) and os.path.exists(mp)): print(lang, 'skipped: no translation'); return False
        meta, body = json.load(open(mp, encoding='utf-8')), open(bp, encoding='utf-8').read()
    h = open(site + ('/index.html' if en else '/%s/index.html' % lang), encoding='utf-8').read()
    T, D = esc(meta['title']), esc(meta['description'])
    h = re.sub(r'<title>.*?</title>', lambda m: '<title>'+T+'</title>', h, 1)
    h, n = re.subn(r'<meta name="description" content="[^"]*">', lambda m: '<meta name="description" content="'+D+'">\n<meta name="robots" content="@ROBOTS@">', h, 1); assert n == 1
    h = re.sub(r'<meta name="robots" content="index[^"]*">\n?', '', h)
    h = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', '', h)
    h, n1 = re.subn(r'<link rel="canonical" href="[^"]*">\n', '', h); h, n2 = re.subn(r'<meta property="og:url" content="[^"]*">\n', '', h); assert n1 == 1 and n2 == 1, (lang, n1, n2)
    url = lambda l: 'https://virtuse.com/sophie-cfo.html' if l == 'en' else 'https://virtuse.com/%s/cfo.html' % l
    links = ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (l, url(l)) for l in ['en'] + LANGS)
    links += '<link rel="alternate" hreflang="x-default" href="%s">\n<link rel="canonical" href="%s">\n<meta property="og:url" content="%s">\n' % (url('en'), url(lang), url(lang))
    h, n = re.subn(r'(<meta name="robots" content="@ROBOTS@">\n)', lambda m: '<meta name="robots" content="index, follow">\n' + links, h, 1); assert n == 1, lang
    for k, v in (('og:title', T), ('twitter:title', T), ('og:description', D), ('twitter:description', D)):
        h = re.sub('(' + k + r'" content=")[^"]*', lambda m: m.group(1) + v, h)
    h = re.sub(r'<script type="application/ld\+json" id="virtuse-ld">.*?</script>\n?', '', h, 1, flags=re.S)
    assert 'application/ld+json' not in h, lang
    i = h.index('</head>'); h = h[:i] + ld(lang, meta, body, url) + h[i:]
    # the homepage's stage switch is not read on this page; paid plans are open
    h, n = re.subn(r'<meta name="vb-cfo-stage" content="[^"]*">\n', '', h); assert n == 1, lang
    # body for this language: paths, app language, Slovak screens, note about the app language
    app_lang = 'sk' if lang == 'sk' else 'en'
    body = body.replace('href="cfo/?', 'href="%scfo/?lang=%s&amp;' % (pre, app_lang))
    assert 'cfo/?utm' not in body
    if not en:
        body = body.replace('src="img/', 'src="../img/').replace('srcset="img/', 'srcset="../img/').replace('src="logo-', 'src="../logo-')
        for pg in LOCAL_PAGES:
            if not os.path.exists('%s/%s/%s' % (site, lang, pg)): body = body.replace('href="%s' % pg, 'href="../%s' % pg)
        body = body.replace('data-consultation-lang="en"', 'data-consultation-lang="%s"' % lang)
    if lang == 'sk': body = re.sub(r'(img/sophie/app-[a-z]+)(-m)?\.webp', r'\1-sk\2.webp', body)
    note = meta.get('app_lang_note', '')
    assert body.count('<!--APPLANG-->') == 1, lang
    body = body.replace('<!--APPLANG-->', (' ' + note) if note else '')
    i = h.index('</head>'); h = h[:i] + css + h[i:]
    a = h.index('<main class="wrap" id="top">'); b = h.index('  <footer class="footer-main">')
    h = h[:a] + body + h[b:]
    m = re.search(r'<script>\n\(function \(\) \{\n  var amt = .*?</script>\n', h, re.S); assert m, lang; h = h[:m.start()] + h[m.end():]
    h = re.sub(r'// CFO waitlist form in the CFO section.*?\n\}\)\(\);\n', '', h, flags=re.S)
    h = re.sub(r'// CFO panel clicks \(audit stage only\)\n.*?\n\}\);\n', '', h, flags=re.S)
    assert 'waitForm' not in h, lang
    # the 3D cube starts on the visitor's first movement; until then the page shows the poster of the same cube
    a1 = "  const idle = () => (window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 300));\n  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });\n"
    assert h.count(a1) == 1, lang
    h = h.replace(a1, "  const evs = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'];\n  const start = () => { evs.forEach((e) => window.removeEventListener(e, start)); (window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 100)); };\n  evs.forEach((e) => window.addEventListener(e, start, { passive: true }));\n")
    h = h.replace(' aria-current="page"', '')
    h = h.replace('<script type="importmap">', TOGGLE + PAUSE + TABS + '<script type="importmap">', 1)
    for x, y in CUBE:
        assert h.count(x) == 1, (lang, x); h = h.replace(x, y)
    # nav: Sophie item first in Tools; the nav button opens the app
    a = '<div class="nav-drop" id="nd-tools">'; assert h.count(a) == 1
    h = re.sub(r'<a href="[^"]*" id="nav(?:Cfo|Sophie)"[^>]*>.*?</a>', '', h, flags=re.S)
    h = h.replace(a, a + '<a href="%s" id="navSophie" aria-current="page"><span class="nd-t">Sophie CFO <span class="nav-badge">%s</span></span><span class="nd-d">%s</span></a>' % (own, meta['badge_new'], meta['nav_desc']))
    h, n = re.subn(r'<a class="nav-cta" href="concierge\.html[^"]*">.*?</a>', lambda m: '<a class="nav-cta" href="%scfo/?lang=%s&amp;utm_source=sophie&amp;utm_medium=nav" data-cta="sophie_open_nav">%s<span class="sf-nav-long"> CFO</span></a>' % (pre, app_lang, meta['nav_open']), h, flags=re.S); assert n == 1, (lang, n)
    # footer Tools: Sophie CFO after Verdict (replaces an older CFO link if the homepage has one)
    h = re.sub(r'<a href="(?:sophie-)?cfo\.html">[^<]*CFO</a>', '', h)
    h, n = re.subn(r'(<a href="/?verdict\.html">[^<]*<span class="soon (?:cfo-)?foot-badge">[^<]*</span></a>)', r'\1<a href="%s">Sophie CFO</a>' % own, h); assert n == 1, (lang, n)
    # language links go to the same page in the other language
    def lang_link(m):
        # English lives at /sophie-cfo.html, every other language at <lang>/cfo.html
        t = m.group(0); hl = re.search(r'hreflang="([a-z]{2})"', t).group(1)
        return t.replace('index.html', 'sophie-cfo.html' if hl == 'en' else 'cfo.html')
    h, n1 = re.subn(r'<a href="[^"]*index\.html"[^>]*class="lang-opt[^>]*>', lang_link, h)
    h, n2 = re.subn(r'<a href="[^"]*index\.html" hreflang="[a-z]{2}">', lang_link, h)
    assert n1 >= 10 and n2 >= 9, (lang, n1, n2)
    out = site + ('/sophie-cfo.html' if en else '/%s/cfo.html' % lang)
    open(out, 'w', encoding='utf-8').write(h); print(lang, len(h))
    if not en: open('%s/%s/sophie-cfo.html' % (site, lang), 'w', encoding='utf-8').write(STUB % {'l': lang})
    return True

for l in ['en'] + LANGS: build(l)

# sitemap block (kept between its own markers, before the BVG block)
import datetime
def sitemap():
    p = site + '/sitemap.xml'; s = open(p, encoding='utf-8').read()
    url = lambda l: 'https://virtuse.com/sophie-cfo.html' if l == 'en' else 'https://virtuse.com/%s/cfo.html' % l
    m = re.search(r'<!-- SOPHIE:START -->.*?<!-- SOPHIE:END -->\n', s, re.S)
    old = dict(re.findall(r'<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>', m.group(0))) if m else {}
    today = os.environ.get('SOPHIE_DATE') or datetime.date.today().isoformat()
    alts = ''.join('    <xhtml:link rel="alternate" hreflang="%s" href="%s"/>\n' % (l, url(l)) for l in ['en'] + LANGS) + '    <xhtml:link rel="alternate" hreflang="x-default" href="%s"/>\n' % url('en')
    block = '<!-- SOPHIE:START -->\n' + ''.join('  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n%s  </url>\n' % (url(l), old.get(url(l), today), alts) for l in ['en'] + LANGS) + '<!-- SOPHIE:END -->\n'
    if m: s = s[:m.start()] + block + s[m.end():]
    else:
        a = '<!-- BVG:START -->'; assert s.count(a) == 1; s = s.replace(a, block + a)
    open(p, 'w', encoding='utf-8').write(s)
sitemap()
