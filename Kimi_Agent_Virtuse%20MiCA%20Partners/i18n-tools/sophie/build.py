import re,sys
site, sp = sys.argv[1], sys.argv[2]
src = open(site+'/index.html', encoding='utf-8').read()
body = open(sp+'/body.html', encoding='utf-8').read()
css = open(sp+'/style.css', encoding='utf-8').read()
T='Sophie CFO: your wealth in one place | Virtuse'
D='Sophie CFO puts your Bitcoin, stocks, property, cash and debts in one picture, calculated on your device. Free to start, no account. AI answers from €9/month.'
h = src
h = re.sub(r'<title>.*?</title>', '<title>'+T+'</title>', h, 1)
h = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="'+D+'">\n<meta name="robots" content="noindex, follow">', h, 1)
h = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', '', h)
h = h.replace('<link rel="canonical" href="https://virtuse.com/">\n','')
h = h.replace('<meta property="og:url" content="https://virtuse.com/">\n','')
h = re.sub(r'(og:title" content=")[^"]*', r'\g<1>'+T, h); h = re.sub(r'(twitter:title" content=")[^"]*', r'\g<1>'+T, h)
h = re.sub(r'(og:description" content=")[^"]*', r'\g<1>'+D, h); h = re.sub(r'(twitter:description" content=")[^"]*', r'\g<1>'+D, h)
h = re.sub(r'<script type="application/ld\+json" id="virtuse-ld">.*?</script>\n?', '', h, 1, flags=re.S)
# styles: append ours after the last head style
i = h.index('</head>'); h = h[:i] + css + h[i:]
# body: replace main content up to the footer
a = h.index('<main class="wrap" id="top">'); b = h.index('  <footer class="footer-main">')
h = h[:a] + body + h[b:]
# drop the homepage-only fee slider script (first script after </main>)
m = re.search(r'<script>\n\(function \(\) \{\n  var amt = .*?</script>\n', h, re.S); h = h[:m.start()] + h[m.end():]
# footer language links point at homepages: keep; mark nothing as current
h = h.replace(' aria-current="page"', '')
toggle = '''<script>
(function () {
  var btns = document.querySelectorAll('.sf-toggle button');
  btns.forEach(function (b) { b.addEventListener('click', function () {
    var p = b.dataset.period;
    btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    document.querySelectorAll('.sf-plans [data-month]').forEach(function (el) { el.textContent = el.dataset[p]; });
  }); });
})();
</script>
'''
h = h.replace('<script type="importmap">', toggle + '<script type="importmap">', 1)
# Sophie cube: hub graphite with a soft light-blue touch
for a,b in [
  ("color: 0x26272c, metalness: 0.9, roughness: 0.4", "color: 0x3e4c5c, metalness: 0.88, roughness: 0.38"),
  ("color: 0x26272d, metalness: 0.75, roughness: 0.5", "color: 0x282a30, metalness: 0.75, roughness: 0.5"),
  ("color: 0x1a1b20, roughness: 0.55", "color: 0x1b1d22, roughness: 0.55"),
  ("new THREE.AmbientLight(0x1a1c22, 0.5)", "new THREE.AmbientLight(0x1a1c22, 0.5)"),
  ("new THREE.DirectionalLight(0xf3f6ff, 3.2)", "new THREE.DirectionalLight(0xf3f6ff, 3.2)"),
  ("new THREE.DirectionalLight(0xffffff, 0.48)", "new THREE.DirectionalLight(0xa9d2f0, 0.75)"),
]:
    assert h.count(a)==1, a
    h=h.replace(a,b)
a='<div class="nav-drop" id="nd-tools">'; assert h.count(a)==1
h=h.replace(a, a+'''<a href="sophie-cfo.html" id="navSophie" aria-current="page"><span class="nd-t">Sophie CFO <span class="nav-badge">New</span></span><span class="nd-d">Your wealth in one place, calculated on your device</span></a>''')

# pause / play for the asset-type rows
pause = """<script>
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
h = h.replace('<script type="importmap">', pause + '<script type="importmap">', 1)
# footer Tools: Sophie CFO after Verdict
a = '<h3>Tools</h3><a href="verdict.html">Verdict <span class="soon foot-badge">Free</span></a>'
assert h.count(a)==1, 'footer tools'
h = h.replace(a, a + '<a href="sophie-cfo.html">Sophie CFO</a>')
# language links: English stays on this page, other languages go to their product page
LANGS = ['sk','cs','de','pl','hu','fr','es','uk','ru']
n0 = h.count('href="index.html" class="lang-opt'); h = h.replace('href="index.html" class="lang-opt', 'href="sophie-cfo.html" class="lang-opt')
n1 = h.count('<a href="index.html" hreflang="en">'); h = h.replace('<a href="index.html" hreflang="en">', '<a href="sophie-cfo.html" hreflang="en">')
assert n0 >= 1 and n1 == 1, (n0, n1)
for l in LANGS:
    c = h.count('href="%s/index.html"' % l)
    assert c >= 2, (l, c)
    h = h.replace('href="%s/index.html"' % l, 'href="%s/cfo.html"' % l)

# nav button: this page's own main action (Partner Finder stays in the Tools menu)
a = '<a class="nav-cta" href="concierge.html?utm_source=concierge&amp;utm_medium=nav">Find partners</a>'
assert h.count(a)==1, 'nav cta'
h = h.replace(a, '<a class="nav-cta" href="cfo/?utm_source=sophie&amp;utm_medium=nav" data-cta="sophie_open_nav">Open Sophie<span class="sf-nav-long"> CFO</span></a>')

# tabs for the app screens
tabs = """<script>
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
h = h.replace('<script type="importmap">', tabs + '<script type="importmap">', 1)

open(site+'/sophie-cfo.html','w',encoding='utf-8').write(h)
print(len(h))
