/* Virtuse Brief signup form, shared by the chart, tool and tax pages and the stories.
   Markup: i18n-tools/brief_signup.py (tools), seo-build/lib/html.mjs (tax guides),
   article.html + stories-build/hubs.mjs (stories). Styles: brief-signup.css.
   Every [data-brief-form] on the page is bound once. The older handlers look for
   #briefForm (site-v2.js) and #subscribeForm / #footerForm (brief-chrome.js); forms
   owned by this file never carry those ids, so load order does not matter. */
(function () {
  'use strict';
  var M = {
    en: { bad: 'Please enter a valid email address.', sending: 'Sending...', ok: "You're in. Brief goes out Monday.", err: 'Something went wrong. Please try again.', net: 'Network error. Please try again.' },
    sk: { bad: 'Zadajte platnú e-mailovú adresu.', sending: 'Odosielam...', ok: 'Hotovo. Brief vám príde v pondelok.', err: 'Niečo sa pokazilo. Skúste to, prosím, znova.', net: 'Chyba siete. Skúste to, prosím, znova.' },
    cs: { bad: 'Zadejte platnou e-mailovou adresu.', sending: 'Odesílání...', ok: 'Hotovo. Brief vám přijde v pondělí.', err: 'Něco se pokazilo. Zkuste to prosím znovu.', net: 'Chyba sítě. Zkuste to prosím znovu.' },
    de: { bad: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.', sending: 'Wird gesendet...', ok: 'Sie sind dabei. Der Brief kommt am Montag.', err: 'Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.', net: 'Netzwerkfehler. Bitte versuchen Sie es erneut.' },
    fr: { bad: 'Veuillez saisir une adresse e-mail valide.', sending: 'Envoi en cours...', ok: 'C’est fait. Le Brief part lundi.', err: 'Une erreur est survenue. Veuillez réessayer.', net: 'Erreur réseau. Veuillez réessayer.' },
    es: { bad: 'Introduzca una dirección de correo válida.', sending: 'Enviando...', ok: 'Listo. El Brief sale el lunes.', err: 'Algo salió mal. Inténtelo de nuevo.', net: 'Error de red. Inténtelo de nuevo.' },
    pl: { bad: 'Prosimy podać prawidłowy adres e-mail.', sending: 'Wysyłanie...', ok: 'Gotowe. Brief ukazuje się w poniedziałek.', err: 'Coś poszło nie tak. Prosimy spróbować ponownie.', net: 'Błąd sieci. Prosimy spróbować ponownie.' },
    hu: { bad: 'Kérjük, adjon meg érvényes e-mail-címet.', sending: 'Küldés...', ok: 'Kész. A Brief hétfőn érkezik.', err: 'Hiba történt. Kérjük, próbálja újra.', net: 'Hálózati hiba. Kérjük, próbálja újra.' },
    uk: { bad: 'Введіть дійсну адресу електронної пошти.', sending: 'Надсилання...', ok: 'Готово. Brief вийде в понеділок.', err: 'Щось пішло не так. Спробуйте ще раз.', net: 'Помилка мережі. Спробуйте ще раз.' },
    ru: { bad: 'Введите действительный адрес электронной почты.', sending: 'Отправка...', ok: 'Готово. Brief выйдет в понедельник.', err: 'Что-то пошло не так. Попробуйте ещё раз.', net: 'Ошибка сети. Попробуйте ещё раз.' }
  };
  var seq = 0;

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

  // Read when needed: article.js sets <html lang> for ?lang= readers after load.
  function pageLang() { return (document.documentElement.lang || 'en').slice(0, 2).toLowerCase(); }
  // There are two Brief lists, Slovak and English.
  function listLang() { return pageLang() === 'sk' || /^\/sk\//.test(location.pathname) ? 'sk' : 'en'; }

  function bind(form) {
    if (form.vbBriefBound) return;
    var inp = form.elements.email, hp = form.elements.website, btn = form.querySelector('button[type="submit"]');
    if (!inp || !btn) return;
    form.vbBriefBound = true;
    var msg = form.querySelector('[data-brief-msg]');
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'bsu-msg';
      msg.setAttribute('aria-live', 'polite');
      form.appendChild(msg);
    }
    if (!msg.id) msg.id = 'bsu-msg-' + (++seq);
    inp.setAttribute('aria-describedby', msg.id);
    var busy = false;
    function say(text, state) { msg.textContent = text; msg.className = 'bsu-msg' + (state ? ' ' + state : ''); }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var T = M[pageLang()] || M.en, email = inp.value.trim(), label = btn.textContent;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        say(T.bad, 'err'); inp.setAttribute('aria-invalid', 'true'); inp.focus();
        return;
      }
      inp.removeAttribute('aria-invalid');
      say('', ''); busy = true; btn.disabled = true; btn.textContent = T.sending;
      vbApi().then(function (api) {
        return api.subscribe({ email: email, hp: hp ? hp.value : '', lang: listLang() });
      }).then(function (r) {
        if (!r.ok) { say(T.err, 'err'); return; }
        form.reset(); say(T.ok, 'ok');
        (window.dataLayer = window.dataLayer || []).push({ event: 'capture_submit', capture_source: form.getAttribute('data-source') || 'page_brief', capture_brief: true });
      }).catch(function () { say(T.net, 'err'); })
        .then(function () { busy = false; btn.disabled = false; btn.textContent = label; });
    });
  }

  function init() { [].forEach.call(document.querySelectorAll('[data-brief-form]'), bind); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
