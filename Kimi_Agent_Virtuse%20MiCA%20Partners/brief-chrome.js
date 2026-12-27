/* Virtuse Brief reader chrome, shared by article.html and blog.html:
   nav toggle, light/dark theme, live ticker,
   subscribe forms, reading progress, plus desk inference for stories.
   Mirrors the chrome parts of news/news.js (desk-owned) without the desk's
   Pulse / issues / archive fetches.
   Pages may set window.VB_UI (localized strings) and window.VB_LANG
   (Worker welcome-email language) before a form is submitted. */
(function () {
  'use strict';
  var MP = 'https://mempool.space/api';
  // All Brief pages (news, blog, stories, article) set data-theme-key="vb-theme-blog"
  // and default to dark, so one choice applies to the whole Brief (checklist 2.3).
  var THEME_KEY = document.documentElement.getAttribute('data-theme-key') || 'vb-theme';
  // Chrome strings per page language: theme toggle, skip link, CFO nav item and card.
  // stories-build/hubs.mjs and i18n-tools/brief_chrome.py parse this block: keep it strict JSON.
  var CHROME_T = /*CHROME-I18N*/{"en":{"skip":"Skip to content","dark":"Dark","light":"Light","toDark":"Switch to dark theme","toLight":"Switch to light theme","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"All your wealth. One picture.","cfoText":"A free app that counts your Bitcoin, stocks, property, cash and debts on your device. No account. AI answers from €9/month.","cfoCta":"Open Virtuse CFO →"},"sk":{"skip":"Preskočiť na obsah","dark":"Tmavý","light":"Svetlý","toDark":"Prepnúť na tmavý motív","toLight":"Prepnúť na svetlý motív","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Celý váš majetok. Jeden obraz.","cfoText":"Bezplatná aplikácia, ktorá vo vašom zariadení spočíta váš Bitcoin, akcie, nehnuteľnosti, hotovosť a dlhy. Bez účtu. Odpovede umelej inteligencie od 9 € mesačne.","cfoCta":"Otvoriť Virtuse CFO →"},"cs":{"skip":"Přeskočit na obsah","dark":"Tmavý","light":"Světlý","toDark":"Přepnout na tmavý motiv","toLight":"Přepnout na světlý motiv","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Celý váš majetek. Jeden obraz.","cfoText":"Bezplatná aplikace, která ve vašem zařízení spočítá váš Bitcoin, akcie, nemovitosti, hotovost a dluhy. Bez účtu. Odpovědi umělé inteligence od 9 € měsíčně. Aplikace je v angličtině a slovenštině.","cfoCta":"Otevřít Virtuse CFO →"},"de":{"skip":"Zum Inhalt springen","dark":"Dunkel","light":"Hell","toDark":"Zum dunklen Design wechseln","toLight":"Zum hellen Design wechseln","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Ihr ganzes Vermögen. Ein Bild.","cfoText":"Eine kostenlose App, die Bitcoin, Aktien, Immobilien, Bargeld und Schulden auf Ihrem Gerät zusammenrechnet. Ohne Konto. KI-Antworten ab 9 €/Monat. Die App gibt es auf Englisch und Slowakisch.","cfoCta":"Virtuse CFO öffnen →"},"fr":{"skip":"Aller au contenu","dark":"Sombre","light":"Clair","toDark":"Passer au thème sombre","toLight":"Passer au thème clair","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Tout votre patrimoine. Une seule vue.","cfoText":"Une application gratuite qui calcule sur votre appareil vos bitcoins, actions, biens immobiliers, liquidités et dettes. Sans compte. Réponses de l'IA à partir de 9 €/mois. L'application est en anglais et en slovaque.","cfoCta":"Ouvrir Virtuse CFO →"},"es":{"skip":"Ir al contenido","dark":"Oscuro","light":"Claro","toDark":"Cambiar al tema oscuro","toLight":"Cambiar al tema claro","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Todo su patrimonio. Una sola imagen.","cfoText":"Una aplicación gratuita que calcula en su dispositivo su Bitcoin, acciones, inmuebles, efectivo y deudas. Sin cuenta. Respuestas de IA desde 9 €/mes. La aplicación está en inglés y eslovaco.","cfoCta":"Abrir Virtuse CFO →"},"pl":{"skip":"Przejdź do treści","dark":"Ciemny","light":"Jasny","toDark":"Przełącz na ciemny motyw","toLight":"Przełącz na jasny motyw","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Cały Państwa majątek. Jeden obraz.","cfoText":"Bezpłatna aplikacja, która na Państwa urządzeniu podlicza Bitcoina, akcje, nieruchomości, gotówkę i długi. Bez konta. Odpowiedzi AI od 9 €/miesiąc. Aplikacja jest po angielsku i słowacku.","cfoCta":"Otwieram Virtuse CFO →"},"hu":{"skip":"Ugrás a tartalomra","dark":"Sötét","light":"Világos","toDark":"Váltás sötét témára","toLight":"Váltás világos témára","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"A teljes vagyona. Egy képben.","cfoText":"Ingyenes alkalmazás, amely az Ön eszközén összesíti a Bitcoint, részvényeket, ingatlanokat, készpénzt és adósságokat. Fiók nélkül. MI-válaszok havi 9 €-tól. Az alkalmazás angolul és szlovákul érhető el.","cfoCta":"Virtuse CFO megnyitása →"},"uk":{"skip":"Перейти до змісту","dark":"Темна","light":"Світла","toDark":"Увімкнути темну тему","toLight":"Увімкнути світлу тему","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Усі ваші статки. Одна картина.","cfoText":"Безкоштовний застосунок, який на вашому пристрої рахує Біткоїн, акції, нерухомість, готівку та борги. Без облікового запису. Відповіді ШІ від 9 €/міс. Застосунок доступний англійською та словацькою.","cfoCta":"Відкрити Virtuse CFO →"},"ru":{"skip":"Перейти к содержанию","dark":"Тёмная","light":"Светлая","toDark":"Включить тёмную тему","toLight":"Включить светлую тему","navCfo":"Virtuse CFO","cfoKicker":"Virtuse CFO","cfoTitle":"Всё ваше состояние. Одна картина.","cfoText":"Бесплатное приложение, которое на вашем устройстве считает Биткоин, акции, недвижимость, наличные и долги. Без учётной записи. Ответы ИИ от 9 €/мес. Приложение доступно на английском и словацком.","cfoCta":"Открыть Virtuse CFO →"}}/*END-CHROME-I18N*/;
  var CT = CHROME_T[(document.documentElement.lang || 'en').slice(0, 2)] || CHROME_T.en;
  window.VB_CHROME_T = CT;
  window.VB_CHROME_ALL = CHROME_T;  // article.js swaps VB_CHROME_T for ?lang= readers
  function $(id) { return document.getElementById(id); }
  function j(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function num(n) { return (n == null || isNaN(n)) ? '—' : n.toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function usd(n) { return (n == null || isNaN(n)) ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n); }
  function compact(n) { return (n == null || isNaN(n)) ? '—' : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n); }
  /* Network hashrate from H/s: "982 EH/s" below one zettahash, "1.03 ZH/s" from there. */
  function hashrate(hs) { if (hs == null || isNaN(hs) || hs <= 0) return '—'; var eh = hs / 1e18; return eh >= 1000 ? (eh / 1000).toFixed(2) + ' ZH/s' : eh.toLocaleString('en-US', { maximumFractionDigits: eh >= 100 ? 0 : 1 }) + ' EH/s'; }

  /* Nav hamburger */
  (function () {
    var btn = $('navToggle'), links = $('navLinks');
    if (!btn || !links) return;
    btn.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) document.body.classList.remove('nav-open'); });
  })();

  /* Theme */
  (function () {
    var btn = $('themeToggle'), label = $('themeToggleLabel');
    if (!btn) return;
    var meta = document.querySelector('meta[name="theme-color"]');
    function current() {
      try { var s = localStorage.getItem(THEME_KEY); if (s === 'light' || s === 'dark') return s; } catch (e) {}
      return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }
    window.VB_THEME_LABEL = function () { apply(current(), false); };
    function apply(theme, persist) {
      document.documentElement.setAttribute('data-theme', theme);
      if (meta) meta.setAttribute('content', theme === 'light' ? '#FBFBFA' : (THEME_KEY === 'vb-theme-blog' ? '#08090a' : '#111110'));
      if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch (e) {} }
      var T = window.VB_CHROME_T || CT, toLight = theme === 'dark';
      btn.setAttribute('aria-label', toLight ? T.toLight : T.toDark);
      btn.setAttribute('title', toLight ? T.toLight : T.toDark);
      label.textContent = toLight ? T.light : T.dark;
    }
    btn.addEventListener('click', function () { apply(current() === 'dark' ? 'light' : 'dark', true); });
    apply(current(), false);
  })();

  /* Subscribe — same Worker (vb-api.js), lang set by the story's language */

  // Newsletter Worker client (vb-api.js), loaded on first use. The same loader
  // sits in every shared script that posts to the Worker; see vb-api.js.
  function vbApi() {
    if (window.VB_API) return Promise.resolve(window.VB_API);
    return window.VB_API_LOADING || (window.VB_API_LOADING = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = '/vb-api.js?v=3';
      s.onload = function () { if (window.VB_API) ok(window.VB_API); else no(new Error('vb-api.js')); };
      s.onerror = function () { window.VB_API_LOADING = null; no(new Error('vb-api.js')); };
      document.head.appendChild(s);
    }));
  }
  function bindSubscribe(form, msg) {
    if (!form) return;
    var btn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ui = (window.VB_UI || {});
      var label = btn.textContent;
      var email = form.elements.email.value.trim();
      msg.textContent = ''; msg.className = 'subscribe-msg';
      if (!email) { msg.textContent = ui.emailReq || 'Email is required.'; msg.classList.add('err'); return; }
      btn.disabled = true; btn.textContent = ui.sending || 'Sending';
      var hp = form.elements.website.value;
      vbApi().then(function (api) {
        return api.subscribe({ email: email, hp: hp, lang: window.VB_LANG || 'en' });
      }).then(function (r) {
        if (r.ok) { form.reset(); msg.textContent = ui.subOk || 'You are on the list. Check your inbox.'; msg.classList.add('ok'); }
        else { msg.textContent = (r.data && r.data.error) || ui.subErr || 'Could not join the list. Try again.'; msg.classList.add('err'); }
      }).catch(function () {
        msg.textContent = ui.netErr || 'Network error. Try again.'; msg.classList.add('err');
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
  }
  bindSubscribe($('subscribeForm'), $('subscribeMsg'));
  bindSubscribe($('footerForm'), $('footerMsg'));

  /* Ticker (same six figures as the Brief) */
  var last = null, timer = null;
  function renderTicker(s) {
    var host = $('tickerTrack'); if (!host) return;
    last = s;
    var parts = [['BTC/USD', s.price, ''], ['24h', s.chg, s.chgClass], ['Hashrate', s.hash, ''], ['Fees', s.fee, ''], ['Sats/$', s.sats, ''], ['Block', s.height, '']];
    function sep() { var x = document.createElement('span'); x.className = 'ticker-sep'; x.setAttribute('aria-hidden', 'true'); x.textContent = '•'; return x; }
    function row() {
      var f = document.createDocumentFragment();
      parts.forEach(function (p, i) {
        if (i) f.appendChild(sep());
        var it = document.createElement('span'); it.className = 'ticker-item';
        it.appendChild(document.createTextNode(p[0] + ' '));
        var st = document.createElement('strong'); st.className = p[2]; st.textContent = p[1] || '—';
        it.appendChild(st); f.appendChild(it);
      });
      return f;
    }
    function group(n) { var g = document.createElement('span'); g.className = 'ticker-group'; for (var i = 0; i < n; i++) { g.appendChild(row()); g.appendChild(sep()); } return g; }
    host.textContent = '';
    var probe = group(1); host.appendChild(probe);
    var w = probe.getBoundingClientRect().width || 1;
    var vw = host.parentElement ? host.parentElement.getBoundingClientRect().width : 1200;
    var n = Math.max(1, Math.ceil((vw + 1) / w));
    host.textContent = ''; host.appendChild(group(n)); host.appendChild(group(n));
  }
  window.addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(function () { if (last) renderTicker(last); }, 150); });
  /* 24h change from CoinGecko (free, no key); cached 2 minutes per tab to stay under its rate limit. */
  var CG = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true';
  function cg() {
    try {
      var c = JSON.parse(sessionStorage.getItem('vb-cg-btc') || 'null');
      if (c && c.b && Date.now() - c.t < 120000) return Promise.resolve(c.b);
    } catch (e) {}
    return j(CG).then(function (d) {
      var b = d && d.bitcoin; if (!b) throw new Error('no data');
      try { sessionStorage.setItem('vb-cg-btc', JSON.stringify({ t: Date.now(), b: b })); } catch (e) {}
      return b;
    });
  }
  function refresh() {
    var s = { price: '—', sats: '—', chg: '—', chgClass: '', hash: '—', fee: '—', height: '—' };
    renderTicker(s);
    j(MP + '/v1/prices').then(function (p) { s.price = usd(p.USD); s.sats = p.USD ? num(Math.round(1e8 / p.USD)) : '—'; renderTicker(s); }).catch(function () {});
    cg().then(function (b) {
      var n = parseFloat(b.usd_24h_change);
      if (s.price === '—' && b.usd) { s.price = usd(b.usd); s.sats = num(Math.round(1e8 / b.usd)); }
      s.chg = isNaN(n) ? '—' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; s.chgClass = n > 0 ? 'up' : (n < 0 ? 'down' : ''); renderTicker(s);
    }).catch(function () {});
    j(MP + '/blocks/tip/height').then(function (h) { s.height = num(h); renderTicker(s); }).catch(function () {});
    j(MP + '/v1/fees/recommended').then(function (f) { s.fee = f.fastestFee != null ? f.fastestFee + ' sat/vB' : '—'; renderTicker(s); }).catch(function () {});
    j(MP + '/v1/mining/hashrate/3d').then(function (m) { s.hash = hashrate(m.currentHashrate); renderTicker(s); }).catch(function () {});
  }
  refresh();

  /* Reading progress (article only) */
  var bar = $('progressBar');
  if (bar) window.addEventListener('scroll', function () {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
  }, { passive: true });
})();

/* Desks: WordPress posts carry no desk field, so the desk is inferred from
   the story text (title counts double). Whole-word matching, so "ban" does
   not hit "bank". Each desk maps to the matching hub service page. DESKS
   holds the English keywords, SK the Slovak ones (word stems, "*" = any
   ending, because Slovak declines them). Other languages fall back to
   Markets more often until a real WP desk tag exists. */
(function () {
  var DESKS = [
    { id: 'mining',   href: 'mining.html',      words: ['mining', 'miner', 'miners', 'hashrate', 'hash rate', 'difficulty', 'asic', 'asics', 'halving'] },
    { id: 'treasury', href: 'treasury.html',    words: ['treasury', 'treasuries', 'saylor', 'microstrategy', 'balance sheet', 'corporate', 'corporations'] },
    { id: 'custody',  href: 'secure.html',      words: ['custody', 'self-custody', 'custodian', 'wallet', 'wallets', 'private key', 'private keys', 'inheritance', 'multisig', 'seed phrase', 'quantum', 'cryptography', 'rsa', 'elliptic curve'] },
    { id: 'policy',   href: 'tax.html',         words: ['regulation', 'regulators', 'mica', 'cbdc', 'cbdcs', 'digital euro', 'sec', 'law', 'laws', 'tax', 'taxes', 'ban', 'government', 'surveillance'] },
    { id: 'macro',    href: 'lending.html',     words: ['fed', 'warsh', 'powell', 'inflation', 'interest rates', 'rate hike', 'debt', 'dollar', 'gold', 'money printing', 'yield', 'yields', 'recession', 'dedollarization', 'de-dollarization'] },
    { id: 'markets',  href: 'buy-bitcoin.html', words: ['etf', 'etfs', 'ibit', 'blackrock', 'price', 'rally', 'sell-off', 'liquidations', 'support', 'resistance', 'flows', 'bull', 'bear'] }
  ];
  // Left out on purpose: "dolárov" (a price unit), "ťažký", "zákazník",
  // "zákonite", "dlhodobo", which only look like desk words.
  var SK = {
    mining: ['ťažb*', 'ťažiar*', 'halvingu', 'halvingom', 'halvingy', 'halvingoch', 'hashratu', 'hashratom'],
    treasury: ['saylora', 'saylorom', 'saylorov*', 'súvah*', 'bitcoinov* firm*', 'firemn* pokladnic*'],
    custody: ['úschov*', 'peňažen*', 'vlastn* kľúč*', 'súkromn* kľúč*', 'dedič*', 'kvantov*', 'postkvantov*', 'kryptografi*'],
    policy: ['regulác*', 'regulátor*', 'zákon', 'zákony', 'zákona', 'zákonov', 'zákonom', 'zákone', 'zákaz', 'zákazy', 'zákazu', 'zákaze', 'daň', 'dane', 'daní', 'daniach', 'daňou', 'daňov*', 'vlád', 'vláda', 'vlády', 'vláde', 'vládu', 'vládou', 'vládam', 'digitáln* eur*', 'cenzúr*', 'dohľad', 'dohľadu', 'dohľadom'],
    macro: ['fedu', 'fedom', 'fede', 'inflác*', 'inflačn*', 'sadzb*', 'sadzieb', 'dlh', 'dlhu', 'dlhy', 'dlhov', 'dlhopis*', 'dolár', 'doláru', 'dolárov* index*', 'zlato', 'zlata', 'zlatu', 'zlate', 'zlatom', 'tlačen*', 'tlačiar*', 'výnos', 'výnosy', 'výnosu', 'výnosov', 'výnosom', 'recesi*', 'centráln* bank*'],
    markets: ['cena', 'ceny', 'cenu', 'cene', 'cenou', 'odliv*', 'prílev*', 'likvidáci*', 'výpredaj*']
  };
  // Stories the word count gets wrong: WordPress post ID -> desk.
  var FIXED = {
    15769: 'treasury', 15770: 'treasury', // Saylor keeps buying (EN, SK)
    15742: 'treasury', 15738: 'treasury', // Saylor on Bitcoin's crash (EN, SK)
    15735: 'treasury',                    // Bitcoin treasury firms split (SK)
    15148: 'treasury', 14841: 'treasury', // Saylor's STRC (EN, SK)
    15402: 'policy'                       // Russell Brand (SK)
  };
  function strip(s) {
    var d = new DOMParser().parseFromString(s || '', 'text/html');
    return (d.body.textContent || '');
  }
  var RX = DESKS.map(function (d) {
    return new RegExp('(^|[^a-z0-9-])(' + d.words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')(?=[^a-z0-9-]|$)', 'g');
  });
  // \b and a-z know no Slovak letters, hence \p{L}.
  var RX_SK = DESKS.map(function (d) {
    return new RegExp('(^|[^\\p{L}\\p{N}-])(' + SK[d.id].map(function (w) { return w.replace(/\*/g, '\\p{L}*'); }).join('|') + ')(?=[^\\p{L}\\p{N}-]|$)', 'gu');
  });
  window.VB_DESKS = DESKS;
  // post: a WP REST post object; uses title + content if present, else excerpt.
  window.VB_inferDesk = function (post) {
    var fixed = FIXED[post.id];
    if (fixed) return DESKS.filter(function (d) { return d.id === fixed; })[0];
    var t = strip(post.title && post.title.rendered);
    var body = strip((post.content && post.content.rendered) || (post.excerpt && post.excerpt.rendered));
    var text = (t + ' ' + t + ' ' + body).toLowerCase();
    var best = DESKS[DESKS.length - 1], bestScore = 0;
    RX.forEach(function (rx, i) {
      var m = text.match(rx), sk = text.match(RX_SK[i]), score = (m ? m.length : 0) + (sk ? sk.length : 0);
      if (score > bestScore) { best = DESKS[i]; bestScore = score; }
    });
    return best;
  };
})();
