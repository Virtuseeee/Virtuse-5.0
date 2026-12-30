/*
 * Virtuse Partner Finder (formerly Bitcoin Concierge) — sticky launcher (sitewide).
 *
 * A small floating bubble, bottom-right, on every top-level EN, SK and
 * CS page. Clicking it opens the Concierge (concierge.html /
 * sk/concierge.html / cs/concierge.html) in an embedded overlay panel
 * via <iframe> — full screen on mobile, a fixed-size panel (~620px
 * tall) on desktop.
 *
 * Trilingual: reads <html lang> at build time (same file, no separate
 * sk/cs variant needed) to pick EN/SK/CS bubble/close copy. The iframe
 * target itself needs no language branching either — 'concierge.html'
 * is a same-directory relative path, so from sk/index.html or
 * cs/index.html it already resolves to that folder's own sibling
 * concierge.html, and from a root EN page it resolves to the root
 * concierge.html.
 *
 * Perf: this script is meant to be loaded with `defer`. It only ever
 * builds the (cheap) bubble button eagerly; the iframe itself — the
 * only network-heavy part — is created lazily, on first click, so the
 * launcher adds no extra request and no render-blocking work to the
 * host page's load.
 *
 * CSS: all rules are injected here (not a separate stylesheet, to
 * keep this a single extra <script> tag per page, matching the
 * lang-detect.js pattern) and every class/id is prefixed `vc-` to
 * avoid colliding with a page's own styles or the legacy AngularJS
 * bundle on the homepage.
 *
 * Include as a deferred script near the end of <body>:
 *   root EN pages:  <script src="concierge-launcher.js" defer></script>
 *   sk/ pages:      <script src="../concierge-launcher.js" defer></script>
 *   cs/ pages:      <script src="../concierge-launcher.js" defer></script>
 * uk/ pages are still out of scope for this rollout.
 */
(function () {
  'use strict';

  // Languages that have their own Concierge page (<lang>/concierge.html).
  // Keep in sync with MODULE_LANGS in the Concierge project (src/lib/i18n.ts).
  var MODULE_LANGS = ['en', 'sk', 'cs', 'de', 'fr', 'es', 'pl', 'hu', 'uk', 'ru'];
  var SCRIPT = document.currentScript;
  var PAGE_LANG = document.documentElement.lang || 'en';
  var HAS_OWN = MODULE_LANGS.indexOf(PAGE_LANG) !== -1;
  var LANG = HAS_OWN ? PAGE_LANG : 'en';
  var COPY = {
    en: {
      bubbleAria: 'Open Partner Finder: compare Bitcoin services that fit your criteria',
      bubbleTitle: 'Which Bitcoin service is right for me?',
      bubbleSub: 'Free · No sign-up · We never hold your keys',
      closeAria: 'Close Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    sk: {
      bubbleAria: 'Otvoriť Partner Finder: porovnajte bitcoinové služby podľa svojich kritérií',
      bubbleTitle: 'Ktorá bitcoinová služba je pre mňa tá pravá?',
      bubbleSub: 'Zadarmo · Bez registrácie · Nikdy nedržíme vaše kľúče',
      closeAria: 'Zavrieť Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    cs: {
      bubbleAria: 'Otevřít Partner Finder: porovnejte bitcoinové služby podle svých kritérií',
      bubbleTitle: 'Která bitcoinová služba je pro mě ta pravá?',
      bubbleSub: 'Zdarma · Bez registrace · Nikdy nedržíme vaše klíče',
      closeAria: 'Zavřít Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    de: {
      bubbleAria: 'Partner Finder öffnen: Bitcoin-Services nach Ihren Kriterien vergleichen',
      bubbleTitle: 'Welcher Bitcoin-Service passt zu mir?',
      bubbleSub: 'Kostenlos · Ohne Anmeldung · Wir verwahren nie Ihre Schlüssel',
      closeAria: 'Partner Finder schließen',
      iframeTitle: 'Virtuse Partner Finder',
    },
    fr: {
      bubbleAria: 'Ouvrir le Partner Finder : comparer les services Bitcoin selon vos critères',
      bubbleTitle: 'Quel service Bitcoin me convient\u00a0?',
      bubbleSub: 'Gratuit · Sans inscription · Nous ne détenons jamais vos clés',
      closeAria: 'Fermer le Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    es: {
      bubbleAria: 'Abrir Partner Finder: compare servicios de Bitcoin según sus criterios',
      bubbleTitle: '¿Qué servicio de Bitcoin me conviene?',
      bubbleSub: 'Gratis · Sin registro · Nunca custodiamos sus claves',
      closeAria: 'Cerrar Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    pl: {
      bubbleAria: 'Otwórz Partner Finder: porównaj usługi bitcoinowe według swoich kryteriów',
      bubbleTitle: 'Która usługa bitcoinowa jest dla mnie?',
      bubbleSub: 'Bezpłatnie · Bez rejestracji · Nigdy nie przechowujemy kluczy',
      closeAria: 'Zamknij Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    hu: {
      bubbleAria: 'Partner Finder megnyitása: Bitcoin-szolgáltatások összevetése a feltételei szerint',
      bubbleTitle: 'Melyik Bitcoin-szolgáltatás illik hozzám?',
      bubbleSub: 'Ingyenes · Regisztráció nélkül · A kulcsait soha nem kezeljük',
      closeAria: 'Partner Finder bezárása',
      iframeTitle: 'Virtuse Partner Finder',
    },
    uk: {
      bubbleAria: 'Відкрити Partner Finder: порівняти Біткоїн-сервіси за вашими критеріями',
      bubbleTitle: 'Який Біткоїн-сервіс мені підходить?',
      bubbleSub: 'Безкоштовно · Без реєстрації · Ми ніколи не зберігаємо ваші ключі',
      closeAria: 'Закрити Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
    ru: {
      bubbleAria: 'Открыть Partner Finder: сравнить Биткоин-сервисы по вашим критериям',
      bubbleTitle: 'Какой Биткоин-сервис мне подходит?',
      bubbleSub: 'Бесплатно · Без регистрации · Мы никогда не храним ваши ключи',
      closeAria: 'Закрыть Partner Finder',
      iframeTitle: 'Virtuse Partner Finder',
    },
  }[LANG];

  function init() {
    injectStyles();
    var bubble = buildBubble();
    document.body.appendChild(bubble);
    revealAfterHero(bubble);

    var overlay = null; // built lazily on first open

    bubble.addEventListener('click', function () {
      if (!overlay) overlay = buildOverlay();
      if (!overlay.isConnected) document.body.appendChild(overlay);
      openOverlay(overlay);
    });
  }

  // Optional data-reveal="after-hero" on the script tag: keep the bubble
  // hidden while the page's .hero is on screen, so it doesn't compete with
  // the hero's own call to action. Pages without the attribute (or
  // without a .hero) show the bubble immediately, as before.
  function revealAfterHero(bubble) {
    if (!SCRIPT || SCRIPT.getAttribute('data-reveal') !== 'after-hero') return;
    var hero = document.querySelector('.hero');
    if (!hero || !('IntersectionObserver' in window)) return;
    bubble.classList.add('vc-hidden');
    new IntersectionObserver(function (entries) {
      bubble.classList.toggle('vc-hidden', entries[0].isIntersecting);
    }).observe(hero);
  }

  function injectStyles() {
    var style = document.createElement('style');
    style.id = 'vc-launcher-styles';
    style.textContent = [
      '.vc-bubble{position:fixed;right:20px;bottom:20px;z-index:99998;',
      'display:flex;align-items:center;gap:10px;cursor:pointer;',
      'background:#17171a;border:1px solid rgba(255,255,255,0.1);',
      'border-radius:999px;padding:10px 10px 10px 10px;',
      'box-shadow:0 8px 28px rgba(0,0,0,0.35);',
      'font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;',
      'transition:transform .15s ease,box-shadow .15s ease;}',
      '.vc-bubble:hover{transform:translateY(-2px);box-shadow:0 12px 34px rgba(0,0,0,0.45);}',
      '.vc-bubble.vc-hidden{opacity:0 !important;visibility:hidden;pointer-events:none;',
      'transform:translateY(8px);transition:opacity .25s ease,transform .25s ease,visibility 0s .25s;}',
      '.vc-bubble-icon{flex:none;width:44px;height:44px;border-radius:50%;',
      'background:#f7931a;color:#0b0b0c;display:flex;align-items:center;',
      'justify-content:center;font-weight:800;font-size:20px;line-height:1;}',
      '.vc-bubble-copy{display:none;flex-direction:column;padding-right:6px;',
      'max-width:210px;}',
      '.vc-bubble:hover .vc-bubble-copy,.vc-bubble:focus-visible .vc-bubble-copy{display:flex;}',
      '.vc-bubble-title{font-size:12.5px;font-weight:700;color:#f2f2f3;',
      'line-height:1.3;}',
      '.vc-bubble-sub{font-size:10.5px;color:#8b949e;line-height:1.3;margin-top:2px;}',
      '@media (max-width:520px){.vc-bubble{right:12px;bottom:12px;padding:4px;',
      'gap:0;background:rgba(23,23,26,0.55);backdrop-filter:blur(6px);',
      '-webkit-backdrop-filter:blur(6px);opacity:0.7;',
      'transition:opacity .2s ease,transform .15s ease,box-shadow .15s ease;}',
      '.vc-bubble:active,.vc-bubble:focus-visible{opacity:1;background:#17171a;}',
      '.vc-bubble-icon{width:34px;height:34px;font-size:15px;}',
      '.vc-bubble-copy{display:none !important;}}',
      '.vc-overlay{position:fixed;inset:0;z-index:99999;display:none;',
      'align-items:flex-end;justify-content:flex-end;',
      'background:rgba(6,6,7,0.55);padding:24px;}',
      '.vc-overlay.vc-open{display:flex;}',
      '.vc-panel{position:relative;width:420px;max-width:100%;height:620px;',
      'max-height:calc(100vh - 48px);border-radius:18px;overflow:hidden;',
      'background:#0b0b0c;border:1px solid rgba(255,255,255,0.12);',
      'box-shadow:0 24px 64px rgba(0,0,0,0.5);}',
      '.vc-panel iframe{width:100%;height:100%;border:0;display:block;}',
      '.vc-close{position:absolute;top:10px;right:10px;z-index:1;width:32px;',
      'height:32px;border-radius:50%;border:1px solid rgba(255,255,255,0.15);',
      'background:rgba(11,11,12,0.75);color:#e6edf3;font-size:16px;',
      'line-height:1;cursor:pointer;display:flex;align-items:center;',
      'justify-content:center;}',
      '.vc-close:hover{background:rgba(255,255,255,0.12);}',
      '@media (max-width:640px){.vc-overlay{padding:0;align-items:stretch;',
      'justify-content:stretch;}',
      '.vc-panel{width:100%;height:100%;max-height:none;border-radius:0;',
      'border:0;}}',
    ].join('');
    document.head.appendChild(style);
  }

  function buildBubble() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vc-bubble';
    btn.setAttribute('aria-label', COPY.bubbleAria);
    btn.innerHTML =
      '<span class="vc-bubble-icon">₿</span>' +
      '<span class="vc-bubble-copy">' +
      '<span class="vc-bubble-title">' + COPY.bubbleTitle + '</span>' +
      '<span class="vc-bubble-sub">' + COPY.bubbleSub + '</span>' +
      '</span>';
    return btn;
  }

  function buildOverlay() {
    var overlay = document.createElement('div');
    overlay.className = 'vc-overlay';
    overlay.id = 'vc-overlay';

    var panel = document.createElement('div');
    panel.className = 'vc-panel';

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'vc-close';
    close.setAttribute('aria-label', COPY.closeAria);
    close.innerHTML = '✕';
    close.addEventListener('click', function () {
      closeOverlay(overlay);
    });

    var iframe = document.createElement('iframe');
    // no utm_*: GTM runs inside the iframe too and would start a new campaign for the visit
    iframe.src = resolveConciergeUrl() + '?embed=launcher';
    iframe.title = COPY.iframeTitle;
    iframe.loading = 'lazy';

    panel.appendChild(close);
    panel.appendChild(iframe);
    overlay.appendChild(panel);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeOverlay(overlay);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('vc-open')) closeOverlay(overlay);
    });

    return overlay;
  }

  function resolveConciergeUrl() {
    // Root EN pages and <lang>/ pages of languages that have their own
    // Concierge open the same-directory concierge.html. Other language
    // folders (no Concierge of their own yet) open the English one one
    // level up -- a bare 'concierge.html' there would 404/redirect.
    // Deploy variants nested one level deep with no concierge.html sibling
    // of their own (mining_deploy/, buybitcoin/, hero/) are out of scope.
    // A page outside its language folder (blog-sk.html) names its target
    // with data-concierge on the script tag.
    if (SCRIPT && SCRIPT.getAttribute('data-concierge')) return SCRIPT.getAttribute('data-concierge');
    return HAS_OWN ? 'concierge.html' : '../concierge.html';
  }

  function openOverlay(overlay) {
    overlay.classList.add('vc-open');
  }

  function closeOverlay(overlay) {
    overlay.classList.remove('vc-open');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
