/* Virtuse Brief as an installable app (PWA). Loaded by news.html and sk/news.html only.
   - registers /brief-sw.js for this page only (scope /news or /sk/news), so the installed Brief opens
     offline with what was loaded last
   - shows "Install the Brief" in the footer ([data-brief-install]) where the browser can install it:
     Chrome/Android open their own prompt; iPhone/iPad get the Share > Add to Home Screen hint
   Nothing about the reader is stored or sent; the worker only keeps the page's own files and data. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || !window.caches) return;
  var sk = location.pathname.indexOf('/sk/') === 0;
  var scope = sk ? '/sk/news' : '/news';
  var hadController = !!navigator.serviceWorker.controller;

  function warm(worker) {
    if (!worker || !window.performance || !performance.getEntriesByType) return;
    var urls = [{ url: location.href.split('#')[0] }];
    performance.getEntriesByType('resource').forEach(function (r) {
      urls.push({ url: r.name, img: r.initiatorType === 'img' || r.initiatorType === 'css' && /\.(png|jpe?g|webp|svg|gif)(\?|$)/i.test(r.name) });
    });
    worker.postMessage({ type: 'warm', urls: urls });
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/brief-sw.js', { scope: scope }).then(function (reg) {
      if (hadController) return;
      // first visit: give the page a moment to load its data, then let the worker store it once
      navigator.serviceWorker.ready.then(function (r) {
        setTimeout(function () { warm(r.active || reg.active); }, 4000);
      });
    }).catch(function () { /* not supported or blocked: the Brief works without it */ });
  });

  // ---- install link in the footer ----
  var T = sk
    ? { ios: 'Na iPhone: ťuknite na Zdieľať a potom na Pridať na plochu.' }
    : { ios: 'On iPhone: tap Share, then Add to Home Screen.' };
  var prompt = null;
  function standalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function ios() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function link() { return document.querySelector('[data-brief-install]'); }
  function show() {
    var a = link();
    if (a && !standalone() && (prompt || ios())) a.hidden = false;
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; show(); });
  window.addEventListener('appinstalled', function () { prompt = null; var a = link(); if (a) a.hidden = true; });
  document.addEventListener('DOMContentLoaded', function () {
    var a = link();
    if (!a) return;
    show();
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (prompt) {
        prompt.prompt();
        prompt.userChoice.then(function () { prompt = null; a.hidden = true; });
        return;
      }
      var hint = document.getElementById('briefInstallHint');
      if (!hint) {
        hint = document.createElement('p');
        hint.id = 'briefInstallHint';
        hint.className = 'footer-copy';
        hint.setAttribute('role', 'status');
        hint.textContent = T.ios;
        a.closest('nav').insertAdjacentElement('afterend', hint);
      } else {
        hint.hidden = !hint.hidden;
      }
    });
  });
})();
