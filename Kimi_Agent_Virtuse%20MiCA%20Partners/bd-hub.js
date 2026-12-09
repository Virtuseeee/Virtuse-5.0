/* Bitcoin Data hub menu (bitcoin-data.html): search filter, mobile drawer, current category.
   The page works without this file: every menu entry is a plain link. */
(function () {
  'use strict';
  var side = document.getElementById('bhSide'); if (!side) return;
  var root = document.documentElement, btn = document.getElementById('bhToggle'), input = document.getElementById('bhSearch');
  var none = side.querySelector('.bh-none'), groups = [].slice.call(side.querySelectorAll('.bh-grp'));

  // the sticky offsets follow the real nav height
  function navH() { var n = document.querySelector('header.nav'); if (n) root.style.setProperty('--nav-h', n.offsetHeight + 'px'); }
  navH(); window.addEventListener('resize', navH);

  function norm(s) { s = (s || '').toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s; }
  function filter() {
    var v = norm(input.value.trim()), any = false;
    groups.forEach(function (g) {
      var hit = !v || norm(g.querySelector('.bh-cat').textContent).indexOf(v) >= 0, n = 0;
      [].forEach.call(g.querySelectorAll('li'), function (li) { var ok = hit || norm(li.textContent).indexOf(v) >= 0; li.hidden = !ok; if (ok) n++; });
      g.hidden = !n; any = any || n > 0;
    });
    none.hidden = any;
  }
  if (input) input.addEventListener('input', filter);

  // focus stays on the button: focusing the search box would pop up the phone keyboard before anyone asked for it
  function open(on) { root.classList.toggle('bh-open', on); if (btn) btn.setAttribute('aria-expanded', String(on)); }
  if (btn) btn.addEventListener('click', function () { open(!root.classList.contains('bh-open')); });
  side.addEventListener('click', function (e) { if (e.target.closest('a')) open(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('bh-open')) { open(false); if (btn) btn.focus(); } });
  window.addEventListener('resize', function () { if (window.innerWidth > 900) open(false); });

  // mark the category in view
  if (!('IntersectionObserver' in window)) return;
  var cats = {}; [].forEach.call(side.querySelectorAll('.bh-cat'), function (a) { cats[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      Object.keys(cats).forEach(function (id) { var on = id === e.target.id; cats[id].classList.toggle('on', on); if (on) cats[id].setAttribute('aria-current', 'true'); else cats[id].removeAttribute('aria-current'); });
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  Object.keys(cats).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
})();
