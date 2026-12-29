/* Virtuse Brief: ticker, theme, pulse, issues, blog, subscribe. */
(function () {
  'use strict';

  /* Language: news.html is English, sk/news.html Slovak (same script). */
  var LANG = /^sk/i.test(document.documentElement.lang || '') ? 'sk' : 'en';
  var LOC = LANG === 'sk' ? 'sk-SK' : 'en-US';
  var I18N = {
    en: {
      pulseUnavailable: 'Pulse unavailable', updated: 'Updated', updatedNow: 'Updated just now', ago: 'ago', min: 'min', h: 'h',
      deskUpdating: 'Desk updating. The next update is on its way.', today: 'Today', story: 'Story', yesterday: 'Yesterday', earlier: 'Earlier',
      switchTo: 'Switch to ', themeWord: ' theme', light: 'light', dark: 'dark',
      emailRequired: 'Email is required.', emailInvalid: 'Please enter a valid email address.', sending: 'Sending',
      subOk: 'You are on the list. Check your inbox.', subFail: 'Could not join the list. Try again.', netErr: 'Network error. Try again.',
      fullStory: 'Full story', readBrief: 'Read this Brief', readAt: 'Read at ', readEssay: 'Read essay',
      beforeRelease: 'Before the release', liveFigures: 'Live figures', unavailable: 'unavailable', gold: 'Gold',
      yoy: 'y/y', mom: 'm/m', flash: 'flash', yoyNotPub: 'y/y not published by BLS', d1: '1d',
      last: 'Last', next: 'Next', expects: 'Market expects', asOf: 'as of', stale: 'older than 3 days',
      kalshiNote: 'Market expects: Kalshi prediction markets, implied probability of the most likely outcome',
      tagNames: { ETF: 'ETF', Macro: 'Macro', World: 'World', Policy: 'Policy', Mining: 'Mining', Security: 'Security' },
      inEnglish: 'In English', source: 'Source', ecbRate: 'ECB deposit rate', btcEur: 'BTC in EUR', skInfl: 'Inflation, Slovakia', nextDecision: 'next decision',
      deskUpdated: 'Desk updated ', nextLabel: 'Next: ', latestIssue: 'Latest issue',
      topicTag: 'Topic of the day', todayAt: 'Today · ', topicLate: 'Today\'s topic is on its way.', prevTopic: 'Previous topic', readTopic: 'Read the topic', perOz: 'per oz', perBarrel: 'per barrel', hikeOdds: 'hike odds', cutOdds: 'cut odds', holdOdds: 'hold odds',
      bp: 'bp', nextShort: 'next', magazine: 'Magazine', minAgo: 'min ago', hAgo: 'h ago', dAgo: 'd ago', d30: '30d', estimate: 'estimate',
      diffSub: function (p, b, h) { return p + ' of the period done. ' + b + ' blocks to go, about ' + h + '.'; },
      feeSub: { low: 'Low. A typical payment costs a few cents.', normal: 'Normal. A typical payment costs well under a dollar.', high: 'High. Small payments can wait for a cheaper block.' },
      halvSub: function (blk, when, r) { return 'Block ' + blk + ', around ' + when + '. Reward falls to ' + r + ' BTC.'; },
      minedSub: function (p) { return p + ' of the 21 million that will ever exist.'; },
      block: 'Block ', blocks: 'blocks', hours: 'hours', days: 'days', fgNames: {}
    },
    sk: {
      pulseUnavailable: 'Pulse je nedostupný', updated: 'Aktualizované pred', updatedNow: 'Aktualizované práve teraz', ago: '', min: 'min', h: 'h',
      deskUpdating: 'Redakcia aktualizuje. Ďalšia aktualizácia je na ceste.', today: 'Dnes', story: 'Článok', yesterday: 'Včera', earlier: 'Skôr',
      switchTo: 'Prepnúť na ', themeWord: ' režim', light: 'svetlý', dark: 'tmavý',
      emailRequired: 'Zadaj e-mail.', emailInvalid: 'Zadaj platnú e-mailovú adresu.', sending: 'Odosiela sa',
      subOk: 'Si na zozname. Skontroluj si schránku.', subFail: 'Prihlásenie sa nepodarilo. Skús to znova.', netErr: 'Chyba siete. Skús to znova.',
      fullStory: 'Celý článok', readBrief: 'Čítať Brief', readAt: 'Čítať na ', readEssay: 'Čítať esej',
      beforeRelease: 'Pred zverejnením', liveFigures: 'Živé údaje', unavailable: 'nedostupné', gold: 'Zlato',
      yoy: 'r/r', mom: 'm/m', flash: 'predbežne', yoyNotPub: 'r/r BLS nezverejnil', d1: '1 d',
      last: 'Naposledy', next: 'Ďalej', expects: 'Trh čaká', asOf: 'k', stale: 'staršie ako 3 dni',
      kalshiNote: 'Trh čaká: trhy predikcií Kalshi, implikovaná pravdepodobnosť najčastejšieho scenára',
      tagNames: { ETF: 'ETF', Macro: 'Makro', World: 'Svet', Policy: 'Regulácia', Mining: 'Ťažba', Security: 'Bezpečnosť' },
      inEnglish: 'Text v angličtine', source: 'Zdroj', ecbRate: 'Sadzba ECB (depozitná)', btcEur: 'BTC v EUR', skInfl: 'Inflácia na Slovensku', nextDecision: 'ďalšie rozhodnutie',
      deskUpdated: 'Aktualizované ', nextLabel: 'Najbližšie: ', latestIssue: 'Najnovšie vydanie',
      topicTag: 'Téma dňa', todayAt: 'Dnes · ', topicLate: 'Dnešná téma sa pripravuje.', prevTopic: 'Predchádzajúca téma', readTopic: 'Čítať tému dňa', perOz: 'za uncu', perBarrel: 'za barel', hikeOdds: 'šanca na zvýšenie', cutOdds: 'šanca na zníženie', holdOdds: 'šanca na bez zmeny',
      bp: 'bázických bodov', nextShort: 'ďalej', magazine: 'Magazín', minAgo: 'min', hAgo: 'h', dAgo: 'd', d30: '30 d', estimate: 'odhad',
      diffSub: function (p, b, h) { return 'Hotových ' + p + ' obdobia. Ostáva ' + b + ' blokov, asi ' + h + '.'; },
      feeSub: { low: 'Nízky. Bežná platba stojí pár centov.', normal: 'Bežný. Platba stojí výrazne menej ako dolár.', high: 'Vysoký. Malé platby môžu počkať na lacnejší blok.' },
      halvSub: function (blk, when, r) { return 'Blok ' + blk + ', približne ' + when + '. Odmena klesne na ' + r + ' BTC.'; },
      minedSub: function (p) { return p + ' z 21 miliónov, ktoré kedy budú existovať.'; },
      block: 'Blok ', blocks: 'blokov', hours: 'hodín', days: 'dní', fgNames: {}
    }
  };
  function tr(k) { var v = I18N[LANG][k]; return v == null ? I18N.en[k] : v; }
  function tagLabel(t) { return (tr('tagNames') || {})[t] || t; }
  /* Pulse copy in the page language. The desk sends title_sk / excerpt_sk;
     on sk/news.html an item without them shows the English text (en: true),
     marked with markEn(). Filters and tag guesses always read the English. */
  function localCopy(it) {
    var sk = LANG === 'sk' && it && typeof it.title_sk === 'string' && it.title_sk.trim();
    if (sk) return { title: it.title_sk, excerpt: typeof it.excerpt_sk === 'string' ? it.excerpt_sk : '', en: false };
    return { title: (it && it.title) || '', excerpt: (it && it.excerpt) || '', en: LANG === 'sk' };
  }
  function markEn(el) {
    var m = document.createElement('span');
    m.className = 'lang-mark';
    m.lang = 'en';
    m.title = tr('inEnglish');
    m.setAttribute('aria-label', tr('inEnglish'));
    m.textContent = 'EN';
    el.appendChild(m);
  }

  /* Links that come from published data (Pulse items) are used only when they are https;
     anything else, a javascript: address included, becomes '#'. */
  function safeHref(u) { return typeof u === 'string' && /^https:\/\//i.test(u) ? u : '#'; }
  var MP = 'https://mempool.space/api';
  var WP = LANG === 'sk' ? 'https://blog.virtuse.com/sk/wp-json/wp/v2/posts' : 'https://blog.virtuse.com/wp-json/wp/v2/posts';
  var STORY_BASE = LANG === 'sk' ? '/sk/stories/' : '/stories/';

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
  var THEME_KEY = 'vb-theme-blog';
  var THEME_DARK = '#08090a';
  var THEME_LIGHT = '#FBFBFA';
  var PULSE_MAX = 4;
  var PULSE_TAGS = ['ETF', 'Macro', 'World', 'Policy', 'Mining', 'Security'];
  /* Tags that may run without Bitcoin in the text (world and macro news). */
  var PULSE_OPEN_TAGS = ['Macro', 'World'];
  var BLOG_CATS = LANG === 'sk' ? '26' : '13,15';
  var BLOG_MAX = 4;
  var ISSUES_MAX = 4;
  /* Placeholder for a missing figure (no em/en dashes in page text). */
  var NA = '\u2026';

  function $(id) { return document.getElementById(id); }
  function j(url, ms) {
    var opts = {};
    if (ms && typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
      opts.signal = AbortSignal.timeout(ms);
    }
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }
  /* No em/en dashes in page text: number ranges get a hyphen, other dashes a comma. */
  function undash(s) {
    return String(s == null ? '' : s)
      .replace(/(\d)\s*[\u2013\u2014]\s*(\d)/g, '$1-$2')
      .replace(/\s*[\u2013\u2014]\s*/g, ', ')
      .replace(/^,\s*/, '')
      .replace(/,\s*([.,;:!?])/g, '$1');
  }
  function strip(s) {
    var doc = new DOMParser().parseFromString(s || '', 'text/html');
    return undash((doc.body.textContent || '').replace('[…]', '…').trim());
  }
  function num(n, d) {
    if (n == null || isNaN(n)) return NA;
    return n.toLocaleString(LOC, { maximumFractionDigits: d == null ? 0 : d });
  }
  function usd(n) {
    if (n == null || isNaN(n)) return NA;
    if (LANG === 'sk') return Math.round(n).toLocaleString('sk-SK') + '\u00a0$';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  }
  function compact(n) {
    if (n == null || isNaN(n)) return NA;
    return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(n);
  }
  /* Network hashrate from H/s: "982 EH/s" below one zettahash, "1.03 ZH/s" from there. */
  function hashrate(hs) {
    if (hs == null || isNaN(hs) || hs <= 0) return NA;
    var eh = hs / 1e18;
    if (eh >= 1000) return (eh / 1000).toFixed(2) + ' ZH/s';
    return num(eh, eh >= 100 ? 0 : 1) + ' EH/s';
  }
  /* Basis points in words: SK declines by number (1 bázický bod, 2-4 bázické body, else bázických bodov). */
  function bpWord(n) {
    if (LANG !== 'sk') return tr('bp');
    var a = Math.abs(n);
    return a === 1 ? 'bázický bod' : (a >= 2 && a <= 4) ? 'bázické body' : tr('bp');
  }
  /* A bare YYYY-MM-DD is a calendar date (read in UTC so it never shifts a day); a full stamp is shown in the desk's zone. */
  function fmtDate(iso) {
    var bare = /^\d{4}-\d\d-\d\d$/.test(String(iso || ''));
    var d = new Date(bare ? iso + 'T12:00:00Z' : iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(LANG === 'sk' ? 'sk-SK' : 'en-GB', { timeZone: bare ? 'UTC' : DESK_TZ, day: 'numeric', month: LANG === 'sk' ? 'long' : 'short', year: 'numeric' });
  }
  /* Edition links go straight to /stories/<slug>/. A missing story page falls back to the
     stories hub (the server 301s article.html?slug= there too). data-issue-slug marks them. */
  var STORY = {};
  function storyPath(slug) {
    return STORY_BASE + encodeURIComponent(slug) + '/';
  }
  function issueLink(slug) {
    return storyPath(slug);
  }
  function linkStories() {
    var links = document.querySelectorAll('a[data-issue-slug]');
    var seen = {};
    [].forEach.call(links, function (a) {
      var slug = a.getAttribute('data-issue-slug');
      if (!slug || seen[slug]) return;
      seen[slug] = 1;
      var apply = function (href) {
        [].forEach.call(document.querySelectorAll('a[data-issue-slug]'), function (x) {
          if (x.getAttribute('data-issue-slug') === slug) x.setAttribute('href', href);
        });
      };
      /* A post whose story page is not on this site yet opens its WordPress
         original (data-fallback, set on cards built from WordPress); without
         one the link goes to the stories hub. */
      var fallback = a.getAttribute('data-fallback') || STORY_BASE;
      apply(STORY[slug] === false ? fallback : storyPath(slug));
      if (STORY[slug] === true || STORY[slug] === false || STORY[slug] === 'pending') return;
      STORY[slug] = 'pending';
      fetch(storyPath(slug), { method: 'HEAD' }).then(function (r) {
        STORY[slug] = !!(r.ok && !r.redirected);
        if (!STORY[slug]) apply(fallback);
      }).catch(function () { STORY[slug] = false; apply(fallback); });
    });
  }
  function setText(id, v) {
    var el = $(id);
    if (el) el.textContent = v;
  }
  function pctClass(n) {
    if (n == null || isNaN(n) || n === 0) return '';
    return n > 0 ? 'up' : 'down';
  }
  function signedPct(n, d) {
    if (n == null || isNaN(n)) return NA;
    var v = Number(n).toLocaleString(LOC, { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d });
    return (n > 0 ? '+' : '') + v + (LANG === 'sk' ? '\u00a0%' : '%');
  }
  function compactBtcK(n) {
    if (n == null || isNaN(n)) return NA;
    var k = n / 1000;
    var s = k.toFixed(1).replace(/\.0$/, '');
    return '$' + s + 'k';
  }
  function feeBand(satVb) {
    if (satVb == null || isNaN(satVb)) return NA;
    if (satVb <= 5) return 'low';
    if (satVb <= 20) return 'normal';
    return 'high';
  }
  /* The desk's clock is Europe/Bratislava, for both the strip and the Pulse header
     (not the visitor's zone, and not Paris or the issue's UTC noon). */
  var DESK_TZ = 'Europe/Bratislava';
  function deskYmd(d) { return d.toLocaleDateString('en-CA', { timeZone: DESK_TZ }); }
  function deskHhmm(d) { return d.toLocaleTimeString('en-GB', { timeZone: DESK_TZ, hour: '2-digit', minute: '2-digit', hour12: false }); }
  /* Pulse header while the desk has items: always "Updated today · HH:MM" (Ras, 2026-11-06).
     HH:MM is the feed's own stamp when that stamp is today, otherwise the time the page opened.
     No items at all stays "Pulse unavailable" (renderPulse). */
  var PULSE_UNAVAILABLE = tr('pulseUnavailable');
  /* "Updated X h ago" from the feed's own stamp (handover F1, 2026-11-11: the old
     "Updated today · HH:MM" hid a stale desk). The Pulse is published once a day
     (06:25 Bratislava), so it is late only after more than a day: over 26 h on a
     weekday 07-23 h Bratislava time shows a quiet "Desk updating" line under the
     header. (8 h, the first value, showed the line every afternoon.) */
  var STALE_H = 26;
  function pulseAgeH(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return null;
    return (Date.now() - d.getTime()) / 36e5;
  }
  function formatPulseUpdated(iso) {
    var hrs = pulseAgeH(iso);
    if (hrs == null) return tr('pulseUnavailable');
    var mins = Math.max(0, Math.round(hrs * 60));
    if (mins < 2) return tr('updatedNow');
    var span = mins < 60 ? mins + '\u00a0' + tr('min') : Math.floor(hrs) + '\u00a0' + tr('h');
    return LANG === 'sk' ? tr('updated') + ' ' + span : tr('updated') + ' ' + span + ' ' + tr('ago');
  }
  function deskHoursNow() {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: DESK_TZ, weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(new Date());
    var wd = '', hr = 0;
    parts.forEach(function (x) { if (x.type === 'weekday') wd = x.value; if (x.type === 'hour') hr = parseInt(x.value, 10); });
    return !/Sat|Sun/.test(wd) && hr >= 7 && hr < 23;
  }
  /* Live Pulse: the note only in desk hours (nothing is late at night or on a weekend).
     Saved copy (Worker down): the note at any hour once the copy is old or has no date. */
  function applyPulseStale(iso, saved) {
    var el = $('pulseStale');
    if (!el) return;
    var hrs = pulseAgeH(iso);
    var stale = saved ? (hrs == null || hrs > STALE_H) : (hrs != null && hrs > STALE_H && deskHoursNow());
    el.textContent = stale ? tr('deskUpdating') : '';
    el.hidden = !stale;
  }
  /* Dateline under the logo: today's date in the desk's zone, on every load. The static HTML
     has an empty, hidden <time> (a written date would be wrong for crawlers and no-JS readers
     from the next day on), so this is the only place the date comes from. */
  function applyTodayStrip() {
    var t = $('todayDate');
    if (!t) return;
    var now = new Date();
    t.setAttribute('datetime', deskYmd(now));
    t.textContent = LANG === 'sk'
      ? now.toLocaleDateString('sk-SK', { timeZone: DESK_TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : now.toLocaleDateString('en-GB', { timeZone: DESK_TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^(\w+) /, '$1, ');
    t.hidden = false;
  }
  /* "Desk updated 06:27" from the Pulse stamp (Bratislava time); the date is added when it is not today. */
  function applyDeskLine(iso) {
    var line = $('deskLine');
    var d = new Date(iso || '');
    if (!line || isNaN(d.getTime())) return;
    var when = deskHhmm(d);
    if (deskYmd(d) !== deskYmd(new Date())) when = dayShort(deskYmd(d)) + ', ' + when;
    setText('deskUpdated', tr('deskUpdated') + when);
    line.hidden = false;
  }
  applyTodayStrip();
  function applyFearGreed(fg) {
    if (!fg || fg.value == null || fg.value === '') return;
    setText('tileFg', String(fg.value) + ' / 100');
    var FG_SK = { 'extreme fear': 'Extrémny strach', 'fear': 'Strach', 'neutral': 'Neutrálne', 'greed': 'Chamtivosť', 'extreme greed': 'Extrémna chamtivosť' };
    var fgLabel = fg.label ? String(fg.label) : 'alternative.me';
    if (LANG === 'sk' && FG_SK[fgLabel.toLowerCase()]) fgLabel = FG_SK[fgLabel.toLowerCase()];
    setText('tileFgLabel', fgLabel);
  }
  function compactArchiveTitle(it) {
    var title = (localCopy(it).title || '').replace(/\s+/g, ' ').trim();
    if (title.length > 72) title = title.slice(0, 69).replace(/\s+\S*$/, '') + '…';
    return undash(title) || tr('story');
  }
  function renderArchive(archive) {
    var host = $('pulseArchive');
    if (!host) return;
    host.textContent = '';
    var items = [];
    var labelText = tr('yesterday');
    if (archive && Array.isArray(archive.items)) {
      items = archive.items;
      if (archive.label && LANG === 'en') labelText = archive.label;
    } else if (Array.isArray(archive)) {
      items = archive;
    }
    items = items.filter(Boolean).slice(0, 2);
    if (!items.length) {
      host.hidden = true;
      return;
    }
    var label = document.createElement('p');
    label.className = 'desk-label';
    label.textContent = labelText;
    host.appendChild(label);
    items.forEach(function (it) {
      var a = document.createElement('a');
      a.href = safeHref(it.url);
      if (it.url && /^https?:/i.test(it.url)) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      if (localCopy(it).en) {
        a.appendChild(document.createTextNode(tagLabel(inferTag(it)) + ' · '));
        var en = document.createElement('span');
        en.lang = 'en';
        en.textContent = compactArchiveTitle(it);
        a.appendChild(en);
        markEn(a);
      } else {
        a.textContent = tagLabel(inferTag(it)) + ' · ' + compactArchiveTitle(it);
      }
      host.appendChild(a);
    });
    host.hidden = false;
  }
  var pulseStamp;
  function applyPulseMeta(data) {
    pulseStamp = data && data.updated;
    applyPulseStale(pulseStamp, !!(data && data.savedCopy));
    applyDeskLine(pulseStamp);
    renderArchive(data && data.archive);
    applyFearGreed(data && data.fear_greed);
  }

  /* Nav hamburger */
  (function () {
    var btn = $('navToggle');
    var links = $('navLinks');
    if (!btn || !links) return;
    btn.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) document.body.classList.remove('nav-open');
    });
  })();

  /* Theme: default dark (shared with blog + stories), persist vb-theme-blog, update theme-color. */
  (function () {
    var btn = $('themeToggle');
    var label = $('themeToggleLabel');
    var meta = document.querySelector('meta[name="theme-color"]');
    function current() {
      try {
        var stored = localStorage.getItem(THEME_KEY);
        if (stored === 'light' || stored === 'dark') return stored;
      } catch (e) {}
      return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    }
    function apply(theme, persist) {
      document.documentElement.setAttribute('data-theme', theme);
      if (meta) meta.setAttribute('content', theme === 'light' ? THEME_LIGHT : THEME_DARK);
      if (persist) {
        try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
      }
      if (!btn) return;
      var next = theme === 'dark' ? 'light' : 'dark';
      var cap = next.charAt(0).toUpperCase() + next.slice(1);
      btn.setAttribute('aria-label', tr('switchTo') + tr(next) + tr('themeWord'));
      btn.setAttribute('title', tr(next) + tr('themeWord'));
      if (label) label.textContent = LANG === 'sk' ? tr(next).charAt(0).toUpperCase() + tr(next).slice(1) : cap;
    }
    if (btn) {
      btn.addEventListener('click', function () {
        apply(current() === 'dark' ? 'light' : 'dark', true);
      });
    }
    apply(current(), false);
  })();

  /* Subscribe success: the V-mark intro (brand/virtuse-logo-loader-*) plays
     once, small, next to the confirmation. Loaded only after a successful
     sign-up, never with prefers-reduced-motion; if the video cannot play the
     text stays on its own. */
  function playMark(msg) {
    try {
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (e) { return; }
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    var name = '/brand/virtuse-logo-loader-' + (light ? 'light' : 'dark');
    var wrap = document.createElement('span');
    wrap.className = 'sub-mark' + (light ? ' is-light' : '');
    wrap.setAttribute('aria-hidden', 'true');
    var v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('disablepictureinpicture', '');
    var last = null;
    [['mp4', 'video/mp4'], ['webm', 'video/webm']].forEach(function (s) {
      var src = document.createElement('source'); src.src = name + '.' + s[0]; src.type = s[1]; v.appendChild(src); last = src;
    });
    function drop() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); msg.classList.remove('has-mark'); }
    last.addEventListener('error', drop);
    v.addEventListener('error', drop);
    wrap.appendChild(v);
    msg.insertBefore(wrap, msg.firstChild);
    msg.classList.add('has-mark');
    var p = v.play && v.play();
    if (p && p.catch) p.catch(drop);
  }

  /* Subscribe: existing Worker, ENG list. Same address check as the Worker (config.js EMAIL_RE). */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function bindSubscribe(form, msg) {
    if (!form) return;
    var btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    var label = btn.textContent;
    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var email = form.elements.email.value.trim();
      var hp = form.elements.website.value;
      if (msg) {
        msg.textContent = '';
        msg.className = 'subscribe-msg';
      }
      if (!email) {
        if (msg) {
          msg.textContent = tr('emailRequired');
          msg.classList.add('err');
        }
        return;
      }
      if (!EMAIL_RE.test(email)) {
        if (msg) {
          msg.textContent = tr('emailInvalid');
          msg.classList.add('err');
        }
        return;
      }
      busy = true;
      btn.disabled = true;
      btn.textContent = tr('sending');
      vbApi().then(function (api) {
        return api.subscribe({ email: email, hp: hp, lang: LANG });
      }).then(function (result) {
        if (result.ok) {
          form.reset();
          if (msg) {
            msg.textContent = tr('subOk');
            msg.classList.add('ok');
            playMark(msg);
          }
        } else if (msg) {
          msg.textContent = (result.data && result.data.error) || tr('subFail');
          msg.classList.add('err');
        }
      }).catch(function () {
        if (msg) {
          msg.textContent = tr('netErr');
          msg.classList.add('err');
        }
      }).then(function () {
        busy = false;
        btn.disabled = false;
        btn.textContent = label;
      });
    });
  }
  bindSubscribe($('subscribeStripForm'), $('subscribeStripMsg'));
  bindSubscribe($('subscribeForm'), $('subscribeMsg'));

  /* Macro figures: data/macro.json (macro-build/build.mjs, daily via the
     Asset returns Action). Read from GitHub first so production stays fresh
     without an upload; the site's own copy is the fallback. */
  var MACRO_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/macro.json';
  var macro = null;
  var btcUsd = null;
  function fmtNum(n, d) { return n == null || isNaN(n) ? NA : Number(n).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pctStr(n, d) { return fmtNum(n, d) + (LANG === 'sk' ? ' %' : '%'); }
  function monthShort(ym) {
    if (!ym) return '';
    var d = new Date(ym.length === 7 ? ym + '-01T12:00:00Z' : ym + 'T12:00:00Z');
    return isNaN(d.getTime()) ? ym : d.toLocaleDateString(LANG === 'sk' ? 'sk-SK' : 'en-US', { month: 'short', timeZone: 'UTC' }).replace(/\.$/, '');
  }
  function dayShort(ymd) {
    var d = new Date(String(ymd).slice(0, 10) + 'T12:00:00Z');
    if (isNaN(d.getTime())) return ymd;
    return LANG === 'sk'
      ? d.getUTCDate() + '.\u00a0' + (d.getUTCMonth() + 1) + '.'
      : d.getUTCDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()];
  }
  function link(href, text, cls) {
    var a = document.createElement('a');
    a.href = href;
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    a.textContent = text;
    if (cls) a.className = cls;
    return a;
  }
  function setChg(id, pct) {
    var el = $(id);
    if (!el) return;
    if (pct == null || isNaN(pct)) { el.textContent = NA; return; }
    el.textContent = signedPct(pct) + ' · ' + tr('d1');
    el.className = pctClass(pct);
  }

  function paintGold() {
    var g = macro && macro.quotes && macro.quotes.gold;
    if (!g || !btcUsd) return;
    setText('tileGold', fmtNum(btcUsd / g.value, 1) + ' oz');
    setText('tileGoldSub', (LANG === 'sk' ? 'pri ' + fmtNum(g.value, 0) + '\u00a0$ za uncu' : 'at $' + fmtNum(g.value, 0) + ' per oz'));
  }
  function macroTicker() {
    var q = macro && macro.quotes;
    if (!q) return [];
    var out = [];
    function add(label, x, d, prefix, suffix) {
      if (!x) return;
      var v = prefix === '$' && LANG === 'sk' ? fmtNum(x.value, d) + '\u00a0$' : (prefix || '') + fmtNum(x.value, d) + (suffix || '');
      out.push([label, x.change_pct == null ? v : v + ' ' + signedPct(x.change_pct), pctClass(x.change_pct)]);
    }
    add('S&P 500', q.spx, 0);
    add(tr('gold'), q.gold, 0, '$');
    add('Brent', q.brent, 2, '$');
    add('EUR/USD', q.eurusd, 4);
    if (q.us10y) {
      var bp = q.us10y.prev != null ? Math.round((q.us10y.value - q.us10y.prev) * 100) : null;
      out.push(['US 10Y', pctStr(q.us10y.value, 2) + (bp == null ? '' : ' ' + (bp > 0 ? '+' : '') + bp + ' bp'), bp == null ? '' : pctClass(bp)]);
    }
    return out;
  }
  /* F2: US CPI shows the last y/y BLS published + the latest m/m; euro area
     and Slovakia carry "flash" while Eurostat marks the figure as estimated. */
  function paintInflation(inf) {
    var pc = LANG === 'sk' ? '\u00a0%' : '%';
    var us = inf.us, ea = inf.ea, sk = inf.sk;
    if (us) {
      setText('rowUsInfl', fmtNum(us.value, 1) + pc);
      var sub = $('rowUsInflSub');
      if (sub) {
        sub.textContent = monthShort(us.month) + ' ' + tr('yoy') + (us.mom != null ? ' · ' + monthShort(us.mom_month) + ' ' + tr('mom') + ' ' + signedPct(us.mom, 1) : '');
        if (us.yoy_published === false) { sub.appendChild(document.createTextNode(' · ')); sub.appendChild(link(us.note_url || us.source_url, tr('yoyNotPub'))); }
      }
    }
    [['rowEaInfl', ea], ['rowSkInfl', sk]].forEach(function (x) {
      if (!x[1]) return;
      setText(x[0], fmtNum(x[1].value, 1) + pc);
      setText(x[0] + 'Sub', monthShort(x[1].month) + ' ' + tr('yoy') + (x[1].flash ? ' · ' + tr('flash') : ''));
    });
  }
  function prices(q) {
    var pc = LANG === 'sk' ? '\u00a0$' : '';
    function money(v, d) { return LANG === 'sk' ? fmtNum(v, d) + pc : '$' + fmtNum(v, d); }
    if (q.spx) { setText('tileSpx', fmtNum(q.spx.value, 0)); setChg('tileSpxChg', q.spx.change_pct); }
    if (q.eurusd) { setText('tileEur', fmtNum(q.eurusd.value, 4)); setChg('tileEurChg', q.eurusd.change_pct); }
    if (q.gold) { setText('rowGold', money(q.gold.value, 0)); setChg('rowGoldChg', q.gold.change_pct); }
    if (q.brent) { setText('rowBrent', money(q.brent.value, 2)); setChg('rowBrentChg', q.brent.change_pct); }
    if (q.us10y) {
      setText('rowUs10', pctStr(q.us10y.value, 2));
      var bp = q.us10y.prev != null ? Math.round((q.us10y.value - q.us10y.prev) * 100) : null;
      var el = $('rowUs10Chg');
      if (el && bp != null) { el.textContent = (bp > 0 ? '+' : '') + bp + '\u00a0' + bpWord(bp) + ' · ' + tr('d1'); el.className = pctClass(bp); }
    }
  }
  /* Central banks: rate, last move, next decision, Kalshi odds where there are any. */
  function paintBanks(cb) {
    var anyOdds = false;
    Array.prototype.forEach.call(document.querySelectorAll('#cbRows li[data-cb]'), function (row) {
      var b = cb[row.getAttribute('data-cb')];
      var v = row.querySelector('b'), sm = row.querySelector('small');
      if (!b || !v || !sm) return;
      v.textContent = LANG === 'sk' ? String(b.rate).replace(/\./g, ',').replace('%', '\u00a0%') : b.rate;
      v.title = b.label + ' · ' + b.source;
      var bits = [];
      var lm = b.last_move;
      if (lm && lm.bp) bits.push((lm.dir === 'down' ? '\u25BC ' : '\u25B2 ') + lm.bp + '\u00a0' + bpWord(lm.bp) + ', ' + dayShort(lm.date));
      if (b.next_meeting) bits.push(tr('nextShort') + '\u00a0' + dayShort(b.next_meeting));
      var e = b.expects;
      if (e && e.prob != null && e.scenario && e.meeting === b.next_meeting) {
        var kind = /hike/i.test(e.scenario) ? 'hikeOdds' : /cut/i.test(e.scenario) ? 'cutOdds' : 'holdOdds';
        bits.push(tr(kind) + ' ' + e.prob + (LANG === 'sk' ? '\u00a0%' : '%'));
        anyOdds = true;
      }
      sm.textContent = bits.join(' · ') || NA;
    });
    if (anyOdds) setText('cbNote', (LANG === 'sk' ? 'Zdroje: Federal Reserve Bank of New York, ECB, Bank of England, Bank of Japan. Šance: trhy predikcií Kalshi.' : 'Sources: Federal Reserve Bank of New York, ECB, Bank of England, Bank of Japan. Odds: Kalshi prediction markets.'));
  }
  /* F1: events that already happened, used to demote "ahead of CPI" stories. */
  function recentEvents() { return (macro && macro.recent_events) || []; }
  function paintCalendar(m) {
    var cal = (m.calendar || []).filter(function (e) { return e.date >= deskYmd(new Date()); }).slice(0, 4);
    var list = $('calList');
    if (!list || !cal.length) return;
    list.textContent = '';
    cal.forEach(function (e) {
      var title = LANG === 'sk' && e.title_sk ? e.title_sk : e.title;
      var li = document.createElement('li');
      li.appendChild(e.url ? link(e.url, title) : document.createTextNode(title));
      var t = document.createElement('b');
      var tm = document.createElement('time');
      tm.setAttribute('datetime', e.time || e.date);
      tm.textContent = dayShort(e.date);
      t.appendChild(tm);
      li.appendChild(t);
      var sm = document.createElement('small');
      if (e.time) sm.textContent = deskHhmm(new Date(e.time)) + (LANG === 'sk' ? ' (Bratislava)' : ' Bratislava');
      li.appendChild(sm);
      list.appendChild(li);
    });
    var first = cal[0], nx = $('nextEvent');
    if (nx) { nx.textContent = tr('nextLabel') + (LANG === 'sk' && first.title_sk ? first.title_sk : first.title) + ' · ' + dayShort(first.date); nx.hidden = false; }
  }

  function paintMacro(m) {
    macro = m;
    prices(m.quotes || {});
    paintInflation(m.inflation || {});
    paintGold();
    paintBanks(m.central_banks || {});
    paintCalendar(m);
    if (window.VBFresh) VBFresh.show(document.querySelector('#numbers .pt-cols'), m.generated);
    if (lastTickerStats) renderTicker(lastTickerStats);
    if (lastPulseItems) renderPulse(lastPulseItems);
  }
  /* GitHub copy and the site's own copy: whichever was generated later wins
     (staging and a fresh deploy can be ahead of main; a failed fetch is skipped). */
  function loadMacro() {
    var tries = [j(MACRO_RAW, 6000), j('/data/macro.json?v=' + Date.now().toString().slice(0, 6), 6000)].map(function (p) {
      return p.then(function (m) { return m && m.quotes ? m : null; }, function () { return null; });
    });
    Promise.all(tries).then(function (res) {
      var best = res.filter(Boolean).sort(function (a, b) { return String(b.generated || '').localeCompare(String(a.generated || '')); })[0];
      if (best) paintMacro(best);
    });
  }
  loadMacro();

  /* Ticker + by-the-numbers tiles. */
  var lastTickerStats = null;
  var tickerResizeTimer = null;
  function renderTicker(stats) {
    var host = $('tickerTrack');
    if (!host) return;
    lastTickerStats = stats;
    var parts = [
      ['BTC/USD', stats.price || NA, ''],
      ['24h', stats.chg || NA, stats.chgClass || ''],
      ['Hashrate', stats.hash || NA, ''],
      ['Fees', stats.fee || NA, ''],
      ['Sats/$', stats.sats || NA, ''],
      ['Block', stats.height || NA, '']
    ];
    macroTicker().forEach(function (m) { parts.push(m); });
    function row() {
      var frag = document.createDocumentFragment();
      parts.forEach(function (p, i) {
        if (i) {
          var sep = document.createElement('span');
          sep.className = 'ticker-sep';
          sep.setAttribute('aria-hidden', 'true');
          sep.textContent = '•';
          frag.appendChild(sep);
        }
        var item = document.createElement('span');
        item.className = 'ticker-item';
        item.innerHTML = p[0] + ' <strong class="' + p[2] + '"></strong>';
        item.querySelector('strong').textContent = p[1];
        frag.appendChild(item);
      });
      return frag;
    }
    function trailingSep() {
      var sep = document.createElement('span');
      sep.className = 'ticker-sep';
      sep.setAttribute('aria-hidden', 'true');
      sep.textContent = '•';
      return sep;
    }
    function makeGroup(copies) {
      var g = document.createElement('span');
      g.className = 'ticker-group';
      for (var i = 0; i < copies; i++) {
        g.appendChild(row());
        g.appendChild(trailingSep());
      }
      return g;
    }
    var allMissing = parts.every(function (p) { return p[1] === NA; });
    if (allMissing && stats.settled) {
      parts = [[tr('liveFigures'), tr('unavailable'), '']];
    }
    host.textContent = '';
    var probe = makeGroup(1);
    host.appendChild(probe);
    var rowW = probe.getBoundingClientRect().width;
    var parent = host.parentElement;
    var viewW = parent ? parent.getBoundingClientRect().width : 1200;
    var copies = Math.max(1, Math.ceil((viewW + 1) / Math.max(rowW, 1)));
    host.textContent = '';
    host.appendChild(makeGroup(copies));
    var loop = makeGroup(copies);
    loop.setAttribute('aria-hidden', 'true');
    host.appendChild(loop);
  }

  window.addEventListener('resize', function () {
    if (tickerResizeTimer) clearTimeout(tickerResizeTimer);
    tickerResizeTimer = setTimeout(function () {
      if (lastTickerStats) renderTicker(lastTickerStats);
    }, 150);
  });

  var LIVE_MS = 8000;
  var UNAVAILABLE = 'n/a';
  /* A figure that never arrived reads "n/a" after its fetch fails; a later failure keeps the last good value. */
  var lastGood = {};
  function liveFail(stats, key, id) {
    if (lastGood[key]) return;
    stats[key] = UNAVAILABLE;
    setText(id, UNAVAILABLE);
    renderTicker(stats);
  }
  function liveOk(stats, key, id, value) {
    lastGood[key] = true;
    stats[key] = value;
    setText(id, value);
  }
  function refreshMarket() {
    var stats = {
      price: NA, sats: NA, chg: NA, chgClass: '', hash: NA, fee: NA, height: NA,
      priceRaw: null, chgRaw: null, feeRaw: null, settled: false
    };
    var pending = 5;
    function done() { pending -= 1; if (pending <= 0) { stats.settled = true; renderTicker(stats); } }

    j(MP + '/v1/prices', LIVE_MS).then(function (p) {
      stats.priceRaw = p.USD;
      btcUsd = p.USD; paintGold();
      liveOk(stats, 'price', 'tilePrice', usd(p.USD));
      liveOk(stats, 'sats', 'tileSats', p.USD ? num(Math.round(1e8 / p.USD)) : NA);
      renderTicker(stats);
    }).catch(function () {
      liveFail(stats, 'price', 'tilePrice');
      liveFail(stats, 'sats', 'tileSats');
    }).then(done);

    j('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT', LIVE_MS).then(function (t) {
      var last = parseFloat(t.lastPrice);
      var n = parseFloat(t.priceChangePercent);
      if (!isNaN(last)) {
        stats.priceRaw = last;
        btcUsd = last; paintGold();
        liveOk(stats, 'price', 'tilePrice', usd(last));
        liveOk(stats, 'sats', 'tileSats', num(Math.round(1e8 / last)));
      }
      if (isNaN(n)) throw new Error('no change');
      stats.chgRaw = n;
      liveOk(stats, 'chg', 'tileChg', signedPct(n));
      setText('tileChg', signedPct(n) + (LANG === 'sk' ? ' · 24 h' : ' · 24h'));
      stats.chgClass = pctClass(n);
      var el = $('tileChg');
      if (el) el.className = stats.chgClass;
      renderTicker(stats);
    }).catch(function () {
      return j('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true', LIVE_MS).then(function (g) {
        var n = g.bitcoin && g.bitcoin.usd_24h_change;
        var px = g.bitcoin && g.bitcoin.usd;
        if (px != null && !isNaN(px)) {
          stats.priceRaw = px;
          btcUsd = px; paintGold();
          liveOk(stats, 'price', 'tilePrice', usd(px));
          liveOk(stats, 'sats', 'tileSats', num(Math.round(1e8 / px)));
        }
        if (n == null || isNaN(n)) throw new Error('no change');
        stats.chgRaw = n;
        liveOk(stats, 'chg', 'tileChg', signedPct(n));
        setText('tileChg', signedPct(n) + (LANG === 'sk' ? ' · 24 h' : ' · 24h'));
        stats.chgClass = pctClass(n);
        var el = $('tileChg');
        if (el) el.className = stats.chgClass;
        renderTicker(stats);
      });
    }).catch(function () {
      liveFail(stats, 'chg', 'tileChg');
    }).then(done);

    j(MP + '/blocks/tip/height', LIVE_MS).then(function (h) {
      liveOk(stats, 'height', 'tileHeight', num(h));
      paintHeight(h);
      renderTicker(stats);
    }).catch(function () { liveFail(stats, 'height', 'tileHeight'); }).then(done);

    j(MP + '/v1/fees/recommended', LIVE_MS).then(function (f) {
      stats.feeRaw = f.fastestFee;
      if (f.fastestFee == null) throw new Error('no fee');
      liveOk(stats, 'fee', 'tileFee', f.fastestFee + ' sat/vB · ' + feeBand(f.fastestFee));
      paintFee(f.fastestFee);
      renderTicker(stats);
    }).catch(function () { liveFail(stats, 'fee', 'tileFee'); }).then(done);

    j(MP + '/v1/mining/hashrate/3d', LIVE_MS).then(function (m) {
      liveOk(stats, 'hash', 'tileHash', hashrate(m.currentHashrate));
      renderTicker(stats);
    }).catch(function () { liveFail(stats, 'hash', 'tileHash'); }).then(done);
  }
  renderTicker({ price: NA, sats: NA, chg: NA, chgClass: '', hash: NA, fee: NA, height: NA, settled: false });
  refreshMarket();
  setInterval(refreshMarket, 60000);

  /* Pulse: Bitcoin-only, max 3 (layout), TAG icon + copy + Read at {Outlet}. */
  function isDeskStory(item) {
    if (!item) return false;
    var src = (item.source || '').toLowerCase();
    if (/weekly take|virtuse/.test(src)) return true;
    return /article\.html(\?|$)/i.test(item.url || '');
  }
  function isBitcoinOnly(item) {
    var blob = ((item && item.title) || '') + ' ' + ((item && item.excerpt) || '');
    if (!/bitcoin|\bbtc\b/i.test(blob)) return false;
    if (/solana|\beth\b|ethereum|\bxrp\b|dogecoin|memecoin|altcoin/i.test(blob) && !/bitcoin|\bbtc\b/i.test(blob)) return false;
    return true;
  }
  function outletCta(item) {
    if (!item) return tr('fullStory');
    if (isDeskStory(item)) return tr('readBrief');
    var src = (item.source || '').replace(/\s+/g, ' ').trim();
    if (!src) return tr('fullStory');
    if (/crypto\s*slate/i.test(src)) return tr('readAt') + 'CryptoSlate';
    return tr('readAt') + src;
  }
  /* The first sentence of an excerpt. A full stop does not end the sentence
     after a single letter ("U.S."), after a known abbreviation ("mld.", "Inc.",
     "vs.") or before a lower-case letter, a digit or a currency sign
     ("18. decembra", "cca. 3 %", "mil. $"). */
  var ABBR = /(?:^|[\s(„"'])(?:approx|vs|inc|ltd|corp|co|mr|mrs|ms|dr|prof|pres|sen|rep|gov|st|no|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|est|etc|e\.g|i\.e|a\.m|p\.m|cca|napr|tzv|resp|atď|mld|mil|tis|čl|ods|písm|str|roč|min|max|ca|pozn|okt|máj|jún|júl)\.$/i;
  function firstSentence(text) {
    text = (text || '').trim();
    var re = /[.!?](?=\s|$)/g, m;
    while ((m = re.exec(text))) {
      var end = m.index + 1;
      if (m[0] !== '.') return text.slice(0, end);
      var head = text.slice(0, end), next = text.slice(end).replace(/^\s+/, '').charAt(0);
      if (!next) return head;
      if (/(?:^|[\s.(])[A-Za-zÀ-ž]\.$/.test(head)) continue;
      if (ABBR.test(head)) continue;
      if (/[0-9$€£%]/.test(next) || (next.toLowerCase() === next && next.toUpperCase() !== next)) continue;
      return head;
    }
    return text;
  }
  /* The title is never cut; only the excerpt is shortened to its first sentence. */
  function twoSentences(item) {
    var title = ((item && item.title) || '').replace(/\s+/g, ' ').trim();
    var excerpt = ((item && item.excerpt) || '').replace(/\s+/g, ' ').trim();
    if (title && !/[.!?…]["”“'’)]?$/.test(title)) title += '.';
    if (title && excerpt) return (title + ' ' + firstSentence(excerpt)).trim();
    return title || firstSentence(excerpt);
  }
  function inferTag(item) {
    var explicit = item && item.tag ? String(item.tag).trim() : '';
    if (/^fed$/i.test(explicit)) return 'Macro';
    if (explicit) {
      var hit = PULSE_TAGS.filter(function (t) {
        return t.toLowerCase() === explicit.toLowerCase();
      })[0];
      if (hit) return hit;
    }
    var blob = (((item && item.title) || '') + ' ' + ((item && item.excerpt) || '')).toLowerCase();
    if (/\betfs?\b|ishares|spot fund/.test(blob)) return 'ETF';
    if (/\bfed\b|fomc|powell|jackson hole|\bcpi\b|inflation|interest rate|central bank|\becb\b|\bgdp\b|recession|bond yield|treasury yield/.test(blob)) return 'Macro';
    if (/miner|hashrate|hash rate|difficulty adjustment/.test(blob)) return 'Mining';
    if (/hack|exploit|stolen|custody breach|\bsecurity\b/.test(blob)) return 'Security';
    return 'Policy';
  }
  function pulseIcon(tag) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#ico-' + tag.toLowerCase());
    svg.appendChild(use);
    return svg;
  }
  /* F1: a story written "ahead of" a release (CPI, jobs report, a rate
     decision) that has since happened drops below the others and is labelled
     "Before the release", so it never leads the Pulse after the numbers are out. */
  var BEFORE_RE = /\b(ahead of|before|awaits?|braces? for|on the eve of|faces?\b[^.]{0,40}\btest)\b/i;
  var EVENT_RE = {
    cpi: /\b(cpi|inflation (data|report|print|figures?))\b/i,
    nfp: /\b(nfp|jobs report|payrolls|non-?farm)\b/i,
    fed: /\b(fomc|fed (decision|meeting)|powell)\b/i,
    ecb: /\becb\b/i,
    boe: /\b(boe|bank of england)\b/i,
    boj: /\b(boj|bank of japan)\b/i
  };
  function beforeRelease(it) {
    var blob = ((it && it.title) || '') + ' ' + ((it && it.excerpt) || '');
    if (!BEFORE_RE.test(blob)) return null;
    var pub = Date.parse(it.published || '') || 0;
    var now = Date.now();
    var hit = null;
    recentEvents().forEach(function (e) {
      var t = Date.parse(e.time || e.date);
      if (!hit && EVENT_RE[e.kind] && EVENT_RE[e.kind].test(blob) && t <= now && pub < t) hit = e;
    });
    return hit;
  }
  var lastPulseItems = null;
  function renderPulse(items) {
    var list = $('pulseList');
    var empty = $('pulseEmpty');
    if (!list || !empty) return;
    lastPulseItems = items;
    list.textContent = '';
    var shorts = (items || []).filter(function (it) {
      if (!it || isDeskStory(it)) return false;
      return PULSE_OPEN_TAGS.indexOf(inferTag(it)) !== -1 || isBitcoinOnly(it);
    }).slice(0, PULSE_MAX).map(function (it) {
      return { it: it, before: beforeRelease(it) };
    });
    shorts = shorts.filter(function (x) { return !x.before; }).concat(shorts.filter(function (x) { return x.before; }));
    if (!shorts.length) {
      setText('pulseUpdated', PULSE_UNAVAILABLE);
      empty.hidden = false;
      return;
    }
    setText('pulseUpdated', formatPulseUpdated(pulseStamp));
    empty.hidden = true;
    shorts.forEach(function (x) {
      var it = x.it;
      var tagName = inferTag(it);
      var text = localCopy(it);
      var li = document.createElement('li');
      li.className = 'pt-news-item' + (x.before ? ' is-before' : '');
      var k = document.createElement('p');
      k.className = 'pt-kicker';
      var tag = document.createElement('span');
      tag.className = 'pt-tag pt-tag-' + tagName.toLowerCase();
      tag.textContent = tagLabel(tagName);
      k.appendChild(tag);
      var ago = timeAgo(it.published);
      if (ago) { var t = document.createElement('time'); t.setAttribute('datetime', it.published); t.textContent = ago; k.appendChild(t); }
      if (x.before) {
        var bf = document.createElement('span');
        bf.className = 'pulse-before';
        bf.textContent = tr('beforeRelease') + ' · ' + (LANG === 'sk' && x.before.title_sk ? x.before.title_sk : x.before.title);
        k.appendChild(bf);
      }
      var a = document.createElement('a');
      a.className = 'pt-news-title';
      a.href = safeHref(it.url);
      if (it.url && /^https?:/i.test(it.url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      if (text.en) a.lang = 'en';
      a.textContent = undash(text.title || '');
      var src = document.createElement('small');
      src.textContent = (it.source || '').replace(/\s+/g, ' ').trim();
      if (text.en) markEn(src);
      li.appendChild(k);
      li.appendChild(a);
      li.appendChild(src);
      list.appendChild(li);
    });
  }
  /* "3 h ago" from an ISO stamp; nothing for a missing or future stamp. */
  function timeAgo(iso) {
    var t = Date.parse(iso || '');
    if (isNaN(t)) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 0) return '';
    if (m < 60) return Math.max(1, m) + '\u00a0' + tr('minAgo');
    if (m < 48 * 60) return Math.floor(m / 60) + '\u00a0' + tr('hAgo');
    return Math.floor(m / 1440) + '\u00a0' + tr('dAgo');
  }
  /* Saved copies for when the Worker does not answer: the one on GitHub is refreshed daily by
     the Asset returns Action, the one on this server at each deploy. The newer one is shown. */
  var PULSE_LOCAL = '/news/news-pulse.json?v=20261229';
  var PULSE_RAW = 'https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/news/news-pulse.json';
  function savedPulse() {
    var get = function (u) {
      return j(u, 3000).then(function (d) { return d && Array.isArray(d.items) && d.items.length ? d : null; }).catch(function () { return null; });
    };
    var time = function (d) { return Date.parse(d.updated) || 0; };
    return Promise.all([get(PULSE_LOCAL), get(PULSE_RAW)]).then(function (c) {
      var d = c[0] && c[1] ? (time(c[1]) > time(c[0]) ? c[1] : c[0]) : c[0] || c[1];
      if (!d) throw new Error('no saved pulse');
      d.savedCopy = true;
      return d;
    });
  }
  /* Worker GET /pulse.json, 3 s limit (the local copy is the fallback). */
  function fetchPulseRemote() {
    return vbApi().then(function (api) {
      return api.fetchWithTimeout(api.url('/pulse.json'), {}, 3000, function (r) {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      });
    }).then(function (data) {
      if (!data || !Array.isArray(data.items) || !data.items.length) throw new Error('bad remote pulse');
      return data;
    });
  }
  /* Test hook, staging and localhost only: ?pulse_fixture=sk loads
     /news/test/pulse-sk.json instead of the Worker. */
  function pulseFixture() {
    if (!/^(staging\.virtuse\.com|localhost|127\.0\.0\.1)$/.test(location.hostname)) return null;
    var m = /[?&]pulse_fixture=([a-z0-9-]+)/.exec(location.search);
    return m ? '/news/test/pulse-' + m[1] + '.json' : null;
  }
  function loadPulseData() {
    var fx = pulseFixture();
    if (fx) return j(fx);
    return fetchPulseRemote().catch(savedPulse);
  }
  function loadPulse() {
    loadPulseData().then(function (data) {
      applyPulseMeta(data || {});
      var local = (data && data.items) || [];
      // Only an https feed is fetched (the Worker's schema says the same).
      if (data && /^https:\/\//i.test(data.feed || '')) {
        return j(data.feed, 5000).then(function (remote) {
          var items = (remote && remote.items) || remote;
          renderPulse(Array.isArray(items) && items.length ? items : local);
        }).catch(function () { renderPulse(local); });
      }
      renderPulse(local);
    }).catch(function () {
      applyPulseMeta({});
      renderPulse([]);
    });
  }
  loadPulse();

  /* Tools: a live example in each card.
     Retirement: BTC × price ÷ (spending × 12), no growth or inflation (the full
     calculator goes year by year). Price: CoinGecko BTC/EUR, else the
     calculator's own default. Returns: data/asset-returns.json (same file as
     the Asset Class Returns page). Tax: copied from seo-build/data
     (seo-data.json + meta.json taxSk), as of Q3 2026; update with them. */
  var TOOLS_T = {
    en: {
      years: function (y) { return y === 1 ? 'year' : 'years'; }, lessThanYear: 'Less than 1 year',
      at: ' at ', perMonth: '/mo', priceNote: function (p, d) { return 'Example at ' + p + '/BTC (' + d + '), with no growth or inflation.'; },
      stack: 'Stack', spending: 'Spending',
      assets: { BTC: 'Bitcoin', DBC: 'Commodities', SPY: 'US stocks', GLD: 'Gold', VGK: 'EU stocks', BIL: 'Cash' },
      kicker: function (y, r1, n, p1, r2, p2) { return y + ': <em>' + r1 + ' of ' + n + '</em> (' + p1 + '). 10 years: <em>' + r2 + ' of ' + n + '</em> (' + p2 + ' a year).'; },
      noData: 'Live data unavailable. See the full table.',
      arNote: function (d) { return 'Yahoo Finance, USD total return, as of ' + d + '.'; },
      ord: function (n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
    },
    sk: {
      years: function (y) { var n = Math.round(y); if (Math.abs(y - n) > 0.05) return 'roka'; return n === 1 ? 'rok' : (n >= 2 && n <= 4 ? 'roky' : 'rokov'); }, lessThanYear: 'Menej ako 1 rok',
      at: ' pri ', perMonth: '/mes.', priceNote: function (p, d) { return 'Príklad pri ' + p + '/BTC (' + d + '), bez rastu a inflácie.'; },
      stack: 'Zásoba', spending: 'Výdavky',
      assets: { BTC: 'Bitcoin', DBC: 'Komodity', SPY: 'US akcie', GLD: 'Zlato', VGK: 'Eur. akcie', BIL: 'Hotovosť' },
      kicker: function (y, r1, n, p1, r2, p2) { return y + ': <em>' + r1 + ' z ' + n + '</em> (' + p1 + '). 10 rokov: <em>' + r2 + ' z ' + n + '</em> (' + p2 + ' ročne).'; },
      noData: 'Živé dáta nie sú dostupné. Pozri celú tabuľku.',
      arNote: function (d) { return 'Yahoo Finance, total return v USD, k ' + d + '.'; },
      ord: function (n) { return n + '.'; }
    }
  };
  var TAX = [
    { id: 'sk', code: 'SK', en: "Slovakia", sk: "Slovensko",
        enLine: "19 to 35% income tax. No holding-period exemption.",
        skLine: "19 až 35 % daň z príjmov. Bez oslobodenia podľa doby držby." },
    { id: 'cz', code: 'CZ', en: "Czechia", sk: "Česko",
        enLine: "15% income tax (23% above threshold). Tax-free after 3 years of holding (up to CZK 40 million a year), or if total crypto sale proceeds in the year are at most CZK 100,000.",
        skLine: "15 % daň z príjmov (23 % nad stanovenou hranicou). Bez dane po 3 rokoch držby (do 40 miliónov Kč ročne) alebo ak úhrn príjmov z predaja kryptoaktív v roku nepresiahne 100 000 Kč." },
    { id: 'pl', code: 'PL', en: "Poland", sk: "Poľsko",
        enLine: "19% flat capital gains tax. No holding-period exemption.",
        skLine: "19 % jednotná daň z kapitálových výnosov. Bez oslobodenia podľa doby držby." },
    { id: 'at', code: 'AT', en: "Austria", sk: "Rakúsko",
        enLine: "27.5% KESt (capital gains tax). Tax-free after 1 year only for crypto bought before March 2021.",
        skLine: "27,5 % KESt (daň z kapitálových výnosov). Po 1 roku bez dane len pri kryptomenách kúpených pred marcom 2021." },
    { id: 'de', code: 'DE', en: "Germany", sk: "Nemecko",
        enLine: "Up to 45% income tax (progressive). 0% after a 1-year holding period.",
        skLine: "Až 45 % daň z príjmov (progresívna). 0 % po 1-ročnej dobe držby." },
    { id: 'hu', code: 'HU', en: "Hungary", sk: "Maďarsko",
        enLine: "15% personal income tax on crypto income. No holding-period exemption.",
        skLine: "15 % daň z príjmov z kryptoaktív. Bez oslobodenia podľa doby držby." },
    { id: 'si', code: 'SI', en: "Slovenia", sk: "Slovinsko",
        enLine: "No tax on private disposal gains (business trading is taxed).",
        skLine: "Súkromné zisky z predaja sa nezdaňujú (podnikateľské obchodovanie áno)." },
    { id: 'hr', code: 'HR', en: "Croatia", sk: "Chorvátsko",
        enLine: "12% on crypto gains (since 2024). Tax-free after a 2-year holding period.",
        skLine: "12 % zo ziskov z kryptomien (od roku 2024). Bez dane po 2 rokoch držby." },
    { id: 'ro', code: 'RO', en: "Romania", sk: "Rumunsko",
        enLine: "16% income tax on crypto gains (10% until 2025). No holding-period exemption.",
        skLine: "16 % daň z príjmov zo ziskov z kryptomien (do roku 2025: 10 %). Bez oslobodenia podľa doby držby." },
    { id: 'bg', code: 'BG', en: "Bulgaria", sk: "Bulharsko",
        enLine: "10% flat tax on gains. No holding-period exemption.",
        skLine: "10 % jednotná daň zo ziskov. Bez oslobodenia podľa doby držby." },
    { id: 'nl', code: 'NL', en: "Netherlands", sk: "Holandsko",
        enLine: "Box 3 wealth tax on a deemed return (about 36% of the assumed yield). Tax-free allowance (€59,357 per person, 2026).",
        skLine: "Majetková daň Box 3 (približne 36 % z predpokladaného výnosu). Nezdaniteľná časť (59 357 € na osobu, 2026)." },
    { id: 'fr', code: 'FR', en: "France", sk: "Francúzsko",
        enLine: "31.4% flat tax (PFU: 12.8% income tax + 18.6% social charges, 2026). No holding-period exemption.",
        skLine: "31,4 % paušálna daň (PFU: 12,8 % daň z príjmov + 18,6 % sociálne odvody, 2026). Bez oslobodenia podľa doby držby." },
    { id: 'es', code: 'ES', en: "Spain", sk: "Španielsko",
        enLine: "19 to 30% progressive tax on savings income. No holding-period exemption.",
        skLine: "19 až 30 % progresívna daň z kapitálových príjmov. Bez oslobodenia podľa doby držby." }
  ];
  function initTools() {
    var T = TOOLS_T[LANG];
    var grid = document.getElementById('toolsGrid');
    if (!grid) return;
    var price = 74649, priceDay = '2026-11-12', stackBtc = 1, spend = 2000, taxId = 'sk';
    function n1(v, d) { return Number(v).toLocaleString(LOC, { minimumFractionDigits: d, maximumFractionDigits: d }); }
    function eur(v) { return Number(Math.round(v)).toLocaleString(LOC, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }); }
    function pct(v) { var x = v * 100, a = Math.abs(x); return (x >= 0 ? '+' : '−') + n1(a, a >= 10 ? 0 : 1); }
    /* YYYY-MM-DD -> 12. novembra 2026 / 12 Nov 2026 (Slovak: month as a word, no numeric dates) */
    function day(iso) { var d = new Date(iso + 'T12:00:00Z'); return LANG === 'sk' ? d.toLocaleDateString('sk-SK', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
    function pctFull(v) { var x = v * 100; return (x >= 0 ? '+' : '\u2212') + n1(Math.abs(x), 1) + (LANG === 'sk' ? '\u00a0%' : '%'); }
    function chips(box, values, label, current, pick) {
      box.innerHTML = '';
      values.forEach(function (v) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'tool-chip';
        b.textContent = label(v);
        b.setAttribute('aria-pressed', v === current ? 'true' : 'false');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); pick(v); });
        box.appendChild(b);
      });
    }
    function renderRc() {
      var y = (stackBtc * price) / (spend * 12);
      setText('rcYears', y < 1 ? T.lessThanYear : '≈ ' + n1(y, 1) + ' ' + T.years(y));
      setText('rcSub', n1(stackBtc, stackBtc < 1 ? 1 : 0) + ' BTC' + T.at + eur(spend) + T.perMonth);
      setText('rcNote', T.priceNote(eur(price), day(priceDay)));
      chips(document.getElementById('rcStackChips'), [0.5, 1, 2], function (v) { return n1(v, v < 1 ? 1 : 0) + ' BTC'; }, stackBtc, function (v) { stackBtc = v; renderRc(); });
      chips(document.getElementById('rcSpendChips'), [1000, 2000, 3000], eur, spend, function (v) { spend = v; renderRc(); });
    }
    function renderTax() {
      chips(document.getElementById('taxChips'), TAX.map(function (c) { return c.id; }), function (id) {
        return TAX.filter(function (c) { return c.id === id; })[0].code;
      }, taxId, function (id) { taxId = id; renderTax(); });
      var btns = document.querySelectorAll('#taxChips .tool-chip');
      TAX.forEach(function (c, i) { if (btns[i]) btns[i].setAttribute('aria-label', c[LANG]); });
      var c = TAX.filter(function (x) { return x.id === taxId; })[0];
      var line = document.getElementById('taxLine');
      line.innerHTML = '';
      var strong = document.createElement('strong');
      strong.textContent = c[LANG] + ': ';
      line.appendChild(strong);
      line.appendChild(document.createTextNode(LANG === 'sk' ? c.skLine : c.enLine));
    }
    function renderReturns(d) {
      var keep = ['BTC', 'DBC', 'SPY', 'GLD', 'VGK', 'BIL'];
      var years = d.years.slice(-6), off = d.years.length - 6;
      var head = document.querySelector('#arTable thead'), body = document.querySelector('#arTable tbody');
      head.innerHTML = '<tr><th class="ar-name"></th>' + years.map(function (y) { return '<th>’' + String(y).slice(2) + '</th>'; }).join('') + '</tr>';
      body.innerHTML = '';
      keep.forEach(function (t) {
        var row = d.rows.filter(function (r) { return r.ticker === t; })[0];
        if (!row) return;
        var tr = document.createElement('tr');
        var th = document.createElement('th');
        th.className = 'ar-name'; th.scope = 'row'; th.textContent = T.assets[t];
        tr.appendChild(th);
        row.returns.slice(off).forEach(function (v) {
          var td = document.createElement('td');
          if (v == null) { td.textContent = NA; } else {
            td.className = 'ar-cell ' + (v >= 0.5 ? 'is-pos-hi' : v >= 0.1 ? 'is-pos' : v >= 0 ? 'is-pos-lo' : v > -0.1 ? 'is-neg-lo' : v > -0.5 ? 'is-neg' : 'is-neg-hi');
            td.textContent = pct(v);
          }
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      var btc = d.rows.filter(function (r) { return r.ticker === 'BTC'; })[0];
      var last = d.rows.filter(function (r) { return r.returns[r.returns.length - 1] != null; });
      var ann = d.rows.filter(function (r) { return r.annualized != null; });
      if (btc && last.length === ann.length) {
        var ytd = btc.returns[btc.returns.length - 1];
        var r1 = 1 + last.filter(function (r) { return r.returns[r.returns.length - 1] > ytd; }).length;
        var r2 = 1 + ann.filter(function (r) { return r.annualized > btc.annualized; }).length;
        document.getElementById('arKicker').innerHTML = T.kicker(d.ytdYear, T.ord(r1), last.length, pctFull(ytd), T.ord(r2), pctFull(btc.annualized));
      }
      setText('arNote', T.arNote(day(d.asOf)));
    }
    renderRc();
    renderTax();
    j('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur&include_last_updated_at=true', LIVE_MS).then(function (g) {
      var p = g && g.bitcoin && +g.bitcoin.eur, t = g && g.bitcoin && +g.bitcoin.last_updated_at;
      if (p > 0 && t > 0) { price = p; priceDay = new Date(t * 1000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bratislava' }); renderRc(); }
    }).catch(function () {});
    j('https://raw.githubusercontent.com/Virtuseeee/Virtuse-5.0/main/Kimi_Agent_Virtuse%2520MiCA%2520Partners/data/asset-returns.json', LIVE_MS)
      .catch(function () { return j('/data/asset-returns.json', LIVE_MS); })
      .then(renderReturns)
      .catch(function () { var t = document.getElementById('arTable'); if (t) t.hidden = true; setText('arKicker', T.noData); setText('arNote', 'Yahoo Finance'); });
  }
  initTools();


  /* Newsletter issues and Magazine posts: one card shape for both. */
  function issueHref(issue) {
    if (issue.url) return issue.url;
    return issue.slug ? issueLink(issue.slug) : '#';
  }
  function markIssue(a, slug) {
    if (slug) a.setAttribute('data-issue-slug', slug);
  }
  function imgOf(post) {
    try { return post._embedded['wp:featuredmedia'][0].source_url || ''; } catch (e) { return ''; }
  }
  /* WordPress keeps smaller copies of every upload (300 / 768 / 1024 / 1536 px).
     SRCSET maps an original's URL to those copies (same shape only, no square crops),
     so phones take a 768 px copy instead of the original. */
  var LEAD_SIZES = '(max-width: 900px) calc(100vw - 32px), 620px';
  var SIDE_SIZES = '(max-width: 900px) calc(100vw - 32px), 300px';
  var CARD_SIZES = '(max-width: 600px) calc(100vw - 32px), 300px';
  var SRCSET = {};
  function remember(posts) {
    (posts || []).forEach(function (p) {
      try {
        var m = p._embedded['wp:featuredmedia'][0], d = m.media_details, ratio = d.width / d.height, seen = {}, out = [];
        var all = Object.keys(d.sizes || {}).map(function (k) { return d.sizes[k]; });
        all.push({ width: d.width, height: d.height, source_url: m.source_url });
        all.forEach(function (x) {
          if (!x || !x.width || !x.height || !x.source_url || seen[x.width]) return;
          if (Math.abs(x.width / x.height - ratio) > 0.02 * ratio) return;
          seen[x.width] = 1; out.push(x.source_url + ' ' + x.width + 'w');
        });
        if (out.length > 1) {
          SRCSET[m.source_url] = out.join(', ');
          all.forEach(function (x) { if (x && x.source_url && !SRCSET[x.source_url]) SRCSET[x.source_url] = SRCSET[m.source_url]; });
        }
      } catch (e) { /* no featured image */ }
    });
  }
  function sizedImg(img, url, sizes) {
    var ss = SRCSET[url];
    if (ss) { img.sizes = sizes; img.srcset = ss; } else img.removeAttribute('srcset');
    img.src = url;
  }
  /* Images already on the page when an answer arrives; one that has already
     finished loading is left alone (no second download). */
  function upgradeImages() {
    Array.prototype.forEach.call(document.querySelectorAll('main img'), function (img) {
      var ss = SRCSET[img.getAttribute('src')];
      if (!ss || img.hasAttribute('srcset') || (img.complete && img.naturalWidth)) return;
      img.sizes = img.closest('#heroLead') ? LEAD_SIZES : img.closest('#heroSecond, #heroThird') ? SIDE_SIZES : CARD_SIZES;
      img.srcset = ss;
    });
  }
  function dateMs(iso) {
    var t = Date.parse(iso || '');
    return isNaN(t) ? 0 : t;
  }
  /* A deck of at most `max` characters: whole sentences when they fit, else words + "…". */
  function shortDek(t, max) {
    t = undash(String(t || '').replace(/\s+/g, ' ').replace(/\s*(\[…\]|\[\.\.\.\]|…)\s*$/, '').trim());
    if (t.length <= max) return t;
    var parts = t.match(/[^.!?]+[.!?]+(\s|$)/g) || [], out = '';
    for (var i = 0; i < parts.length; i++) {
      if ((out + parts[i]).trim().length > max) break;
      out += parts[i];
    }
    out = out.trim();
    if (out.length >= max * 0.45) return out;
    return t.slice(0, max).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…';
  }
  function fromIssue(i) {
    return { slug: i.slug, url: i.url || '', title: undash(i.title || ''), excerpt: shortDek(i.excerpt, 240), date: i.date, image: i.image || '', author: i.author || 'Ras Vasilisin', lang: i.lang || '' };
  }
  function fromWp(p) {
    return {
      slug: p.slug, url: '', title: strip(p.title && p.title.rendered), excerpt: shortDek(strip(p.excerpt && p.excerpt.rendered), 240),
      date: p.date, image: imgOf(p), author: 'Ras Vasilisin',
      fallback: /^https:\/\/blog\.virtuse\.com\//.test(p.link || '') ? p.link : ''
    };
  }
  function itemHref(it) { return it.url || (it.slug ? issueLink(it.slug) : STORY_BASE); }
  function linkTo(a, it) {
    a.href = itemHref(it);
    if (!it.url) markIssue(a, it.slug);
    if (it.fallback) a.setAttribute('data-fallback', it.fallback);
    if (it.lang) a.setAttribute('hreflang', it.lang);
  }
  function card(it, note) {
    var art = document.createElement('article');
    art.className = 'pt-card';
    if (it.image) {
      var ia = document.createElement('a');
      ia.className = 'pt-card-img';
      ia.tabIndex = -1;
      ia.setAttribute('aria-hidden', 'true');
      linkTo(ia, it);
      var img = document.createElement('img');
      img.loading = 'lazy';
      img.alt = '';
      sizedImg(img, it.image, CARD_SIZES);
      ia.appendChild(img);
      art.appendChild(ia);
    }
    var h = document.createElement('h3');
    h.className = 'pt-card-title';
    var a = document.createElement('a');
    linkTo(a, it);
    a.textContent = it.title;
    h.appendChild(a);
    art.appendChild(h);
    if (it.excerpt) {
      var p = document.createElement('p');
      p.className = 'pt-card-dek';
      p.textContent = it.excerpt;
      art.appendChild(p);
    }
    var d = document.createElement('p');
    d.className = 'pt-card-date';
    var t = document.createElement('time');
    t.setAttribute('datetime', String(it.date || '').slice(0, 10));
    t.textContent = fmtDate(it.date);
    d.appendChild(t);
    if (note) d.appendChild(document.createTextNode(' · ' + note));
    art.appendChild(d);
    return art;
  }
  /* Hero lead and the right column: a Magazine story each (image, kicker, title, deck). */
  function fillStory(id, it, sizes, eager) {
    var el = $(id);
    if (!el) return;
    if (!it) { el.hidden = true; return; }
    el.hidden = false;
    var ia = el.querySelector('.pt-lead-img, .pt-second-img');
    if (ia) {
      linkTo(ia, it);
      var old = ia.querySelector('img');
      if (!old || old.getAttribute('src') !== it.image) {
        ia.textContent = '';
        if (it.image) {
          var img = document.createElement('img');
          img.alt = '';
          if (eager) img.setAttribute('fetchpriority', 'high'); else img.loading = 'lazy';
          sizedImg(img, it.image, sizes);
          ia.appendChild(img);
        }
      }
    }
    var t = el.querySelector('.pt-kicker time');
    if (t) { t.setAttribute('datetime', String(it.date || '').slice(0, 10)); t.textContent = fmtDate(it.date); }
    var by = el.querySelector('.pt-by');
    if (by) by.textContent = it.author || '';
    var h = el.querySelector('h2 a');
    if (h) { linkTo(h, it); h.textContent = it.title; }
    var dek = el.querySelector('.pt-dek');
    if (dek) dek.textContent = it.excerpt || '';
    var more = el.querySelector('.pt-more');
    if (more) linkTo(more, it);
    el.removeAttribute('aria-busy');
  }

  var ISSUES = [];
  function isIssue(i) { return i && i.slug && !i.essay && i.title; }
  /* Newsletter: the four newest issues, newest first; the static first card stays when it is still the newest. */
  function paintIssues(list) {
    var grid = $('archiveGrid');
    if (!grid) return;
    var top = list.filter(isIssue).slice(0, ISSUES_MAX);
    if (!top.length) return;
    var stat = $('featured');
    var keep = stat && stat.querySelector('[data-issue-slug="' + top[0].slug + '"]') ? stat : null;
    grid.textContent = '';
    top.forEach(function (i, n) {
      if (n === 0 && keep) { grid.appendChild(keep); return; }
      grid.appendChild(card(fromIssue(i), n === 0 ? tr('latestIssue') : ''));
    });
    linkStories();
  }
  /* Magazine: essays from issues.json + WordPress posts that are not newsletter issues, newest first.
     [0] hero lead, [1] right column, [2..5] the Magazine row. Without any, the newest issues fill the hero. */
  var MAG_KEY = 'vb-mag-' + LANG;
  var magSig = '';
  function magItems(posts) {
    var skip = {}, out = [];
    var lead = ISSUES.filter(isIssue)[0];
    ISSUES.forEach(function (i) { if (isIssue(i) && i !== lead) skip[i.slug] = true; });
    ISSUES.forEach(function (i) {
      if (i && (i.essay || i === lead) && i.slug && !skip[i.slug]) { skip[i.slug] = true; out.push(fromIssue(i)); }
    });
    (posts || []).forEach(function (p) {
      if (!p || !p.slug || skip[p.slug]) return;
      skip[p.slug] = true;
      out.push(fromWp(p));
    });
    out.sort(function (a, b) { return dateMs(b.date) - dateMs(a.date); });
    return out;
  }
  /* WordPress unreachable and nothing cached: essays and the newest issues, newest first. */
  function fallbackItems() {
    var items = magItems([]), seen = {};
    items.forEach(function (x) { seen[x.slug] = true; });
    return items.concat(ISSUES.filter(function (i) { return isIssue(i) && !seen[i.slug]; }).map(fromIssue)).sort(function (a, b) { return dateMs(b.date) - dateMs(a.date); });
  }
  /* The hero: the newest item leads (Topic of the day or a Magazine story, by date), the next two
     fill the right column. The Magazine row always shows the newest Magazine stories, also those
     already in the hero, so a new story is always in the Magazine. */
  function heroTag(id) {
    var el = $(id), tag = el && el.querySelector('.pt-kicker .pt-tag');
    return tag ? { el: tag, cls: tag.className, txt: tag.textContent } : null;
  }
  var LEAD_MORE = (function () { var m = $('heroLead') && $('heroLead').querySelector('.pt-more'); return m ? m.innerHTML : ''; })();
  var TAGS = { heroLead: heroTag('heroLead'), heroSecond: heroTag('heroSecond'), heroThird: heroTag('heroThird') };
  function setTag(id, topic) {
    var t = TAGS[id];
    if (!t) return;
    t.el.className = topic ? 'pt-tag pt-tag-today' : t.cls;
    t.el.textContent = topic ? tr('topicTag') : t.txt;
  }
  function paintMagazine(items) {
    if (items.length < 2) items = fallbackItems();
    var sig = (TOPIC ? TOPIC.slug + ';' : '') + items.slice(0, 3 + BLOG_MAX).map(function (x) { return [x.slug, x.image, x.date, x.title, x.excerpt].join('|'); }).join(',');
    if (!items.length || sig === magSig) return;
    magSig = sig;
    lastMag = items;
    var hero = items.slice();
    if (TOPIC) {
      hero = [TOPIC].concat(items.filter(function (x) { return x.slug !== TOPIC.slug; }));
      hero.sort(function (a, b) { return dateMs(b.date) - dateMs(a.date); });
    }
    /* Optional pin (HERO_PIN below): that story leads the hero even when a newer item exists.
       The Five Charts pin of 7 Dec 2026 was removed on 13 Dec 2026, it kept newer stories out of the lead. */
    var pin = HERO_PIN && HERO_PIN[LANG];
    for (var k = 1; pin && k < hero.length; k++) {
      if (hero[k] && hero[k].slug === pin) { hero.unshift(hero.splice(k, 1)[0]); break; }
    }
    var topicLeads = !!TOPIC && hero[0] === TOPIC;
    fillStory('heroLead', hero[0], LEAD_SIZES, true);
    if (topicLeads) decorateTopic(); else undecorateTopic();
    fillStory('heroSecond', hero[1] && Object.assign({}, hero[1], { excerpt: shortDek(hero[1].excerpt, 150) }), SIDE_SIZES, false);
    fillStory('heroThird', hero[2], SIDE_SIZES, false);
    setTag('heroSecond', !!TOPIC && hero[1] === TOPIC);
    setTag('heroThird', !!TOPIC && hero[2] === TOPIC);
    var section = $('blog'), grid = $('blogGrid');
    var rest = items.slice(0, BLOG_MAX);
    if (section && grid) {
      grid.textContent = '';
      rest.forEach(function (it) { grid.appendChild(card(it)); });
      section.hidden = !rest.length;
    }
    linkStories();
  }
  /* Topic of the day: the newest post in the WordPress category topic-of-the-day (SK tema-dna),
     at most 48 h old. It leads the hero only while it is the newest item; a newer Magazine story
     takes the lead and the topic moves to the right column. Today's post says "Today · 06:25"; one
     from the day before is labelled with its date and a note that today's topic is on its way. The
     post before it is linked underneath. */
  var TOPIC = null, TOPIC_POSTS = null, lastMag = null;
  var HERO_PIN = null; /* no pin: the newest item leads. To pin: { en: '<slug>', sk: '<slug>' } */
  var TOPIC_SLUG = LANG === 'sk' ? 'tema-dna' : 'topic-of-the-day';
  function dayKey(ms) { return new Date(ms).toLocaleDateString('en-CA', { timeZone: DESK_TZ }); }
  function gmtMs(p) { return Date.parse(String((p && (p.date_gmt || p.date)) || '') + (p && p.date_gmt && !/Z$/.test(p.date_gmt) ? 'Z' : '')); }
  function topicFixture() {
    if (!/^(staging\.virtuse\.com|localhost|127\.0\.0\.1)$/.test(location.hostname)) return null;
    var m = /[?&]today_fixture=([a-z0-9-]+)/.exec(location.search);
    return m ? '/news/test/today-' + m[1] + '.json' : null;
  }
  function loadTopicPosts() {
    var fx = topicFixture();
    if (fx) return j(fx).then(function (d) {
      // @0 / @-1 in a fixture date = today / yesterday in the desk's zone.
      return ((d && d[LANG]) || []).map(function (p) {
        ['date', 'date_gmt'].forEach(function (k) {
          p[k] = String(p[k] || '').replace(/^@(-?\d+)/, function (m, n) { return dayKey(Date.now() + Number(n) * 864e5); }).replace(' ', 'T');
        });
        return p;
      });
    });
    var base = WP.replace(/\/posts$/, '');
    return j(base + '/categories?slug=' + TOPIC_SLUG + '&_fields=id', 15000).then(function (cats) {
      if (!cats || !cats[0] || !cats[0].id) return [];
      return j(WP + '?categories=' + cats[0].id + '&per_page=2&orderby=date&order=desc&_embed=wp:featuredmedia', 20000);
    });
  }
  /* Topic look on the hero lead (tag, today's time, late note, "Read the topic", previous topic). */
  function decorateTopic() {
    var el = $('heroLead'), p = TOPIC_POSTS && TOPIC_POSTS[0];
    if (!el || !p) return;
    var ms = gmtMs(p);
    var fresh = dayKey(ms) === dayKey(Date.now());
    el.classList.add('is-topic');
    el.classList.toggle('is-late', !fresh);
    setTag('heroLead', true);
    var t = el.querySelector('.pt-kicker time');
    if (t) {
      t.setAttribute('datetime', new Date(ms).toISOString());
      t.textContent = fresh ? tr('todayAt') + new Date(ms).toLocaleTimeString(LANG === 'sk' ? 'sk-SK' : 'en-GB', { timeZone: DESK_TZ, hour: '2-digit', minute: '2-digit' }) : fmtDate(p.date_gmt ? new Date(ms).toISOString() : p.date);
    }
    var note = el.querySelector('.pt-today-note');
    if (!fresh && !note) {
      note = document.createElement('p');
      note.className = 'pt-today-note';
      note.textContent = tr('topicLate');
      el.querySelector('.pt-dek').insertAdjacentElement('afterend', note);
    }
    if (fresh && note) note.remove();
    var more = el.querySelector('.pt-more');
    if (more) { more.textContent = tr('readTopic') + ' '; var ar = document.createElement('span'); ar.setAttribute('aria-hidden', 'true'); ar.textContent = '→'; more.appendChild(ar); }
    var prev = $('todayPrev'), q = TOPIC_POSTS[1];
    if (prev && q) {
      var it = fromWp(q), a = prev.querySelector('a');
      a.textContent = '';
      var b = document.createElement('b');
      b.textContent = dayKey(gmtMs(q)) === dayKey(ms - 864e5) ? tr('yesterday') : tr('prevTopic');
      a.appendChild(b);
      a.appendChild(document.createTextNode(it.title));
      linkTo(a, it);
      prev.hidden = false;
    }
  }
  /* Back to a plain Magazine lead. */
  function undecorateTopic() {
    var el = $('heroLead');
    if (!el) return;
    el.classList.remove('is-topic', 'is-late');
    setTag('heroLead', false);
    var note = el.querySelector('.pt-today-note');
    if (note) note.remove();
    var more = el.querySelector('.pt-more');
    if (more && LEAD_MORE) more.innerHTML = LEAD_MORE;
    var prev = $('todayPrev');
    if (prev) prev.hidden = true;
  }
  function paintTopic(posts) {
    var p = (posts || [])[0];
    var ms = gmtMs(p);
    if (!$('heroLead') || !p || !isFinite(ms) || Date.now() - ms > 48 * 3600e3) return;
    TOPIC = Object.assign(fromWp(p), { excerpt: shortDek(strip(p.excerpt && p.excerpt.rendered), 280) });
    TOPIC_POSTS = posts;
    if (lastMag) { magSig = ''; paintMagazine(lastMag); }
    else { fillStory('heroLead', TOPIC, LEAD_SIZES, true); decorateTopic(); }
    linkStories();
    upgradeImages();
  }
  function loadTopic() {
    loadTopicPosts().then(function (posts) { remember(posts); paintTopic(posts); }).catch(function () { /* Magazine keeps the column */ });
  }

  function cachedMag() {
    try {
      var c = JSON.parse(window.localStorage.getItem(MAG_KEY) || 'null');
      if (c && c.items && c.items.length && Date.now() - c.t < 7 * 864e5) return c.items;
    } catch (e) { /* storage blocked */ }
    return null;
  }
  function saveMag(items) {
    try { window.localStorage.setItem(MAG_KEY, JSON.stringify({ t: Date.now(), items: items.slice(0, 3 + BLOG_MAX) })); } catch (e) { /* storage blocked */ }
  }
  function loadMagazine() {
    var cached = cachedMag();
    if (cached) paintMagazine(cached);
    j(WP + '?categories=' + BLOG_CATS + '&per_page=12&orderby=date&order=desc&_embed=wp:featuredmedia', 20000).then(function (posts) {
      remember(posts);
      var items = magItems(posts || []);
      if (items.length) saveMag(items);
      paintMagazine(items);
      upgradeImages();
    }).catch(function () {
      if (!magSig) paintMagazine([]);
    });
  }

  j(LANG === 'sk' ? '/news/issues-sk.json?v=20261214a' : '/news/issues.json?v=20261214a').then(function (data) {
    ISSUES = ((data && data.issues) || []).filter(Boolean);
    paintIssues(ISSUES);
    loadMagazine();
    loadTopic();
    // Smaller image copies for the Newsletter covers (one request for all issues).
    var slugs = [];
    ISSUES.filter(isIssue).slice(0, ISSUES_MAX).forEach(function (i) { if (slugs.indexOf(i.slug) < 0) slugs.push(i.slug); });
    if (slugs.length) {
      j(WP + '?slug=' + encodeURIComponent(slugs.join(',')) + '&per_page=20&_embed=wp:featuredmedia', 20000).then(function (posts) {
        remember(posts);
        upgradeImages();
      }).catch(function () { /* keep full-size covers */ });
    }
  }).catch(function () {
    loadMagazine();
    loadTopic();
  });

  /* Bitcoin data: 30-day charts and network figures, loaded when the section comes near the screen. */
  var dataTabs = document.querySelectorAll('.pt-tabs button[data-group]');
  Array.prototype.forEach.call(dataTabs, function (btn) {
    btn.addEventListener('click', function () {
      var g = btn.getAttribute('data-group');
      Array.prototype.forEach.call(dataTabs, function (b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      Array.prototype.forEach.call(document.querySelectorAll('#dataGrid .pt-dc'), function (c) {
        c.hidden = g !== 'all' && c.getAttribute('data-group') !== g;
      });
    });
  });
  function bar(id, frac) {
    var el = $(id);
    if (el) el.style.width = Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%';
  }
  function lineChart(id, vals) {
    var svg = $(id);
    vals = (vals || []).filter(function (v) { return v != null && !isNaN(v); });
    if (!svg || vals.length < 2) return;
    var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), span = mx - mn || 1;
    var pts = vals.map(function (v, i) { return (i * 300 / (vals.length - 1)).toFixed(1) + ',' + (5 + (mx - v) / span * 68).toFixed(1); }).join(' ');
    svg.innerHTML = '<polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" points="' + pts + '"/>';
  }
  function chg30(id, first, last) {
    var el = $(id);
    if (!el || !first) return;
    var p = (last / first - 1) * 100;
    el.textContent = signedPct(p, 1) + ' ' + tr('d30');
    el.className = pctClass(p);
    return p;
  }
  function pctPlain(n, d) { return fmtNum(n, d) + (LANG === 'sk' ? ' %' : '%'); }
  function paintFee(fee) {
    if (fee == null || isNaN(fee)) return;
    setText('dFee', fee + ' sat/vB');
    bar('dFeeBar', fee / 50);
    setText('dFeeSub', tr('feeSub')[feeBand(fee)] || '');
  }
  function paintHeight(h) {
    if (!h || isNaN(h)) return;
    var era = Math.floor(h / 210000), next = (era + 1) * 210000, left = next - h;
    var when = new Date(Date.now() + left * 600000).toLocaleDateString(LANG === 'sk' ? 'sk-SK' : 'en-GB', { month: 'long', year: 'numeric' });
    setText('dHalv', num(left) + ' ' + tr('blocks'));
    bar('dHalvBar', (h - era * 210000) / 210000);
    setText('dHalvSub', tr('halvSub')(num(next), when, num(50 / Math.pow(2, era + 1), 8)));
    setText('dHeight', tr('block') + num(h));
    var mined = 0, r = 50, done = 0;
    while (done + 210000 <= h) { mined += r * 210000; done += 210000; r /= 2; }
    mined += (h - done + 1) * r;
    setText('dMined', (LANG === 'sk' ? fmtNum(mined / 1e6, 2) + '\u00a0milióna BTC' : fmtNum(mined / 1e6, 2) + 'M BTC'));
    bar('dMinedBar', mined / 21e6);
    setText('dMinedSub', tr('minedSub')(pctPlain(mined / 21e6 * 100, 1)));
  }
  var dataLoaded = false;
  function loadData() {
    if (dataLoaded) return;
    dataLoaded = true;
    j('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=30&interval=daily', LIVE_MS).then(function (d) {
      var v = (d.prices || []).map(function (p) { return p[1]; });
      if (btcUsd) v[v.length - 1] = btcUsd;
      lineChart('dPriceChart', v);
      setText('dPrice', usd(v[v.length - 1]));
      var p = chg30('dPriceChg', v[0], v[v.length - 1]);
      var svg = $('dPriceChart');
      if (svg) svg.style.color = p < 0 ? 'var(--down)' : 'var(--up)';
    }).catch(function () { setText('dPrice', UNAVAILABLE); });
    j(MP + '/v1/mining/hashrate/1m', LIVE_MS).then(function (d) {
      var v = (d.hashrates || []).map(function (x) { return x.avgHashrate; });
      lineChart('dHashChart', v);
      setText('dHash', hashrate(d.currentHashrate || v[v.length - 1]));
      chg30('dHashChg', v[0], v[v.length - 1]);
    }).catch(function () { setText('dHash', UNAVAILABLE); });
    j('https://api.alternative.me/fng/?limit=30', LIVE_MS).then(function (d) {
      var v = (d.data || []).map(function (x) { return +x.value; }).reverse();
      var svg = $('dFgChart');
      if (svg && v.length) {
        var w = 300 / v.length;
        svg.innerHTML = v.map(function (x, i) {
          var h = x / 100 * 78, c = x < 25 ? 'var(--down)' : x < 45 ? '#d4a64a' : x < 56 ? 'var(--text-faint)' : 'var(--up)';
          return '<rect x="' + (i * w + 1).toFixed(1) + '" y="' + (78 - h).toFixed(1) + '" width="' + Math.max(1, w - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + c + '"/>';
        }).join('');
      }
      var last = d.data && d.data[0];
      if (last) {
        setText('dFg', last.value);
        var lab = String(last.value_classification || '');
        var FG_SK = { 'extreme fear': 'Extrémny strach', 'fear': 'Strach', 'neutral': 'Neutrálne', 'greed': 'Chamtivosť', 'extreme greed': 'Extrémna chamtivosť' };
        if (LANG === 'sk' && FG_SK[lab.toLowerCase()]) lab = FG_SK[lab.toLowerCase()];
        var el = $('dFgLabel');
        if (el) { el.textContent = lab; el.className = +last.value < 45 ? 'down' : +last.value > 55 ? 'up' : ''; }
        setText('tileFg', last.value + ' / 100');
        setText('tileFgLabel', lab);
      }
    }).catch(function () { setText('dFg', UNAVAILABLE); });
    j('https://api.coingecko.com/api/v3/global', LIVE_MS).then(function (d) {
      var dom = d && d.data && d.data.market_cap_percentage && d.data.market_cap_percentage.btc;
      if (dom == null) throw new Error('no dominance');
      setText('dDom', pctPlain(dom, 1));
      bar('dDomBar', dom / 100);
    }).catch(function () { setText('dDom', UNAVAILABLE); });
    j(MP + '/v1/difficulty-adjustment', LIVE_MS).then(function (d) {
      setText('dDiff', signedPct(d.difficultyChange, 1));
      bar('dDiffBar', d.progressPercent / 100);
      var hrs = d.remainingTime / 36e5;
      var span = hrs < 48 ? Math.round(hrs) + ' ' + tr('hours') : Math.round(hrs / 24) + ' ' + tr('days');
      setText('dDiffSub', tr('diffSub')(pctPlain(d.progressPercent, 1), num(d.remainingBlocks), span));
      setText('dDiffBlock', tr('block') + num(d.nextRetargetHeight));
    }).catch(function () { setText('dDiff', UNAVAILABLE); });
  }
  var dataSection = $('data');
  if (dataSection && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); loadData(); }
    }, { rootMargin: '600px 0px' });
    io.observe(dataSection);
  } else {
    loadData();
  }

})();
