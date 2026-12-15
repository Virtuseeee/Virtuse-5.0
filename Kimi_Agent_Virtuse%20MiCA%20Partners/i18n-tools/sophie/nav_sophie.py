"""Virtuse CFO is the first item of the Tools menu on every page, with the "New" badge.

Run from the site folder:  python3 i18n-tools/sophie/nav_sophie.py [--check]
Idempotent. Also patches seo-build/data/chrome-v2.json and adds the footer link where a page has none.
English links /sophie-cfo.html, every other language <lang>/cfo.html. Texts come from meta.<lang>.json.
"""
import re, sys, json, subprocess, os
HERE = os.path.dirname(os.path.abspath(__file__))
CHECK = '--check' in sys.argv
META = {'en': {'nav_desc': 'Your wealth in one place, calculated on your device', 'badge_new': 'New'}}
for l in 'sk cs de pl hu fr es uk ru'.split():
    META[l] = json.load(open('%s/meta.%s.json' % (HERE, l), encoding='utf-8'))
ITEM = re.compile(r'<a href="([^"]*)" id="nav(?:Cfo|Sophie)"( aria-current="page")?>.*?</a>', re.S)
OPEN = '<div class="nav-drop" id="nd-tools">'
FOOT = re.compile(r'(<a href="[^"]*verdict\.html">[^<]*<span class="soon (?:cfo-)?foot-badge">[^<]*</span></a>)(?!<a href="[^"]*">Virtuse CFO</a>)')

def patch(h, lang):
    if h.count(OPEN) != 1: return h
    m = META.get(lang, META['en'])
    found = ITEM.findall(h)
    href = found[0][0] if found else ('/sophie-cfo.html' if lang == 'en' else '/%s/cfo.html' % lang)
    cur = found[0][1] if found else ''
    h = ITEM.sub('', h)
    item = '<a href="%s" id="navSophie"%s><span class="nd-t">Virtuse CFO <span class="nav-badge">%s</span></span><span class="nd-d">%s</span></a>' % (href, cur, m['badge_new'], m['nav_desc'])
    h = h.replace(OPEN, OPEN + item)
    if '>Virtuse CFO</a>' not in h.split('<footer', 1)[-1] and '<footer' in h:
        a, b = h.split('<footer', 1)
        b = FOOT.sub(lambda x: x.group(1) + '<a href="%s">Virtuse CFO</a>' % href, b, 1)
        h = a + '<footer' + b
    return h

files = subprocess.run(['git', 'grep', '-lI', 'id="nd-tools"', '--', '*.html'], capture_output=True, text=True).stdout.split('\n')
n = 0
for f in filter(None, files):
    if f.startswith('i18n-tools/'): continue
    s = open(f, encoding='utf-8', newline='').read()
    lm = re.search(r'<html[^>]* lang="([a-z]{2})"', s)
    t = patch(s, lm.group(1) if lm else 'en')
    if t != s:
        n += 1
        if not CHECK: open(f, 'w', encoding='utf-8', newline='').write(t)
p = '../seo-build/data/chrome-v2.json'
raw = open(p, encoding='utf-8').read(); d = json.loads(raw)
def walk(v, lang):
    if isinstance(v, str): return patch(v, lang)
    if isinstance(v, dict): return {k: walk(x, lang) for k, x in v.items()}
    if isinstance(v, list): return [walk(x, lang) for x in v]
    return v
for k in d:
    if len(k) == 2: d[k] = walk(d[k], k)
out = json.dumps(d, ensure_ascii=False, indent=1)
if out != raw:
    n += 1
    if not CHECK: open(p, 'w', encoding='utf-8').write(out)
print('changed' if not CHECK else 'stale', n)
sys.exit(1 if CHECK and n else 0)
