/* The Brief invite page (brief-invite.html, sk/brief-invite.html).
   Form 1 signs up with the referral code from ?ref= (POST /subscribe { ..., ref }).
   Form 2 asks for the visitor's own invite link (POST /subscribe { ..., invite: true });
   the Worker emails it only to an address on the Brief list and answers the same either way.
   Both go through vb-api.js, so staging, timeouts and Turnstile work as on every other form.
   Plain ES5 like the rest of the site. */
(function () {
  'use strict';
  var LANG = (document.documentElement.lang || 'en').slice(0, 2) === 'sk' ? 'sk' : 'en';
  var T = {
    en: {
      email: 'Please enter a valid email address.', wait: 'Sending...',
      net: 'We could not send this. Please try again in a moment.',
      joined: 'You are in. Check your inbox for the welcome email; the next Brief arrives on Monday.',
      link: 'If this address is on the Brief list, your personal link is on its way. Check your inbox in a minute.'
    },
    sk: {
      email: 'Zadajte, prosím, platnú e-mailovú adresu.', wait: 'Odosielam...',
      net: 'Nepodarilo sa to odoslať. Skúste to, prosím, o chvíľu znova.',
      joined: 'Hotovo, ste prihlásení. V schránke nájdete uvítací e-mail, ďalší Brief príde v pondelok.',
      link: 'Ak je táto adresa prihlásená do Briefu, osobný odkaz je na ceste. Pozrite sa do schránky o minútu.'
    }
  }[LANG];

  var REF_KEY = 'vb-ref';
  var ref = '';
  var m = /[?&]ref=([0-9a-f]{10})(?:&|$)/.exec(location.search);
  try {
    if (m) sessionStorage.setItem(REF_KEY, m[1]);
    ref = (m && m[1]) || sessionStorage.getItem(REF_KEY) || '';
  } catch (e) { ref = m ? m[1] : ''; }
  if (ref) document.documentElement.classList.add('bi-invited');

  function dl(o) { (window.dataLayer = window.dataLayer || []).push(o); }

  function wire(formId, okId, msgId, payload, okText, source) {
    var form = document.getElementById(formId), ok = document.getElementById(okId), msg = document.getElementById(msgId);
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var em = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { msg.textContent = T.email; form.email.focus(); return; }
      if (!window.VB_API) { msg.textContent = T.net; return; }
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; msg.textContent = T.wait;
      var body = payload(em, form.website.value);
      window.VB_API.postJson('/subscribe', body).then(function (r) {
        btn.disabled = false;
        if (!r || !r.ok || !r.data || !r.data.ok) { msg.textContent = (r && r.data && r.data.error) || T.net; return; }
        msg.textContent = ''; form.hidden = true;
        ok.textContent = okText; ok.hidden = false;
        dl({ event: 'capture_submit', capture_source: source, capture_brief: source === 'brief_invite', page_lang: LANG });
        if (source === 'brief_invite') try { localStorage.setItem('vb-brief-sub', '1'); } catch (e2) {}
      }, function () { btn.disabled = false; msg.textContent = T.net; });
    });
  }

  wire('biJoin', 'biJoinOk', 'biJoinMsg', function (em, hp) {
    var b = { email: em, hp: hp, lang: LANG };
    if (ref) b.ref = ref;
    return b;
  }, T.joined, 'brief_invite');

  wire('biLink', 'biLinkOk', 'biLinkMsg', function (em, hp) {
    return { email: em, hp: hp, lang: LANG, invite: true };
  }, T.link, 'brief_invite_link');
})();
