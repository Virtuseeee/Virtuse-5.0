#!/usr/bin/env python3
"""Build brief-invite.html (EN) and sk/brief-invite.html from the withdrawal pages' chrome.

usage: python3 i18n-tools/brief-invite/build_invite.py

The withdrawal pages carry the current v2 head (CSP with both Workers and Turnstile,
consent, GTM, Cloudflare beacon), nav and footer. This script swaps the page-specific
parts (head texts, <main>, page script) and fails loudly if a marker moved.
The Brief referral rules are in cloudflare-worker/src/features/referral/domain.js;
change the numbers there and here together.
"""
import os, re, sys

SITE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JS_V = 1

PAGES = {
    'en': {
        'src': 'withdrawal.html', 'out': 'brief-invite.html',
        'old_title': 'Withdrawal from the contract',
        'title': 'Read the Virtuse Brief with a friend',
        'old_desc': 'Withdraw from your Verdict full report purchase within 14 days, here online, without giving a reason. Information and model form.',
        'desc': 'Virtuse Brief: one Bitcoin-only email every Monday. Sign up through a friend, or get your own invite link: 3 friends who stay subscribed earn you a month of Virtuse CFO free.',
        'main': '''<main class="wrap" id="top">
  <div class="buy-hero2 lg-hero"><h1>Read the Brief <span>with a friend</span></h1>
  <p class="sp-lead">Virtuse Brief is one email every Monday. Bitcoin only, no tokens, no PR.</p></div>
  <div class="wd-card" id="join">
    <div class="k"><span class="bi-ref-on">You were invited</span><span class="bi-ref-off">Virtuse Brief</span></div>
    <h2>Get the Brief</h2>
    <p>Every Monday: the week in Bitcoin, the numbers behind it and what it means for your plan. Unsubscribe with one click.</p>
    <form class="wd-form" id="biJoin" novalidate>
      <label>Your email<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="wd-btn" type="submit">Get the Brief</button>
    </form>
    <div class="wd-msg" id="biJoinMsg" aria-live="polite"></div>
    <p class="wd-ok" id="biJoinOk" role="status" hidden></p>
    <p class="bi-fine">We use your address only to send the Brief. <a href="privacy-policy.html#brief-referral">Privacy policy</a>.</p>
  </div>
  <div class="wd-card bi-card2" id="link">
    <div class="k">Already reading the Brief?</div>
    <h2>Get your own invite link</h2>
    <p>Every 3 people who sign up through your link and stay subscribed for 7 days earn you one month of Virtuse CFO free. We email the link and your count to the address you are subscribed with.</p>
    <form class="wd-form" id="biLink" novalidate>
      <label>The email you get the Brief at<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="wd-btn bi-btn2" type="submit">Email me my link</button>
    </form>
    <div class="wd-msg" id="biLinkMsg" aria-live="polite"></div>
    <p class="wd-ok" id="biLinkOk" role="status" hidden></p>
  </div>
<div class="legacy">
<section class="faq-section" id="rules">
  <div class="sec-label">How it works</div>
  <details open>
    <summary>What counts as a referral</summary>
    <div class="faq-answer"><p style="margin:0">Someone who signs up through your link with an address that was not on the Brief list before, and is still subscribed 7 days later. Your own address and addresses that were subscribed before do not count, and each address counts once.</p></div>
  </details>
  <details open>
    <summary>The reward</summary>
    <div class="faq-answer"><p style="margin:0">Every 3 confirmed referrals earn one month of Virtuse CFO free (the monthly plan, normally €9). We email you a single-use code to enter at checkout. If the code cannot be created at once, your free month stays reserved and the code follows by email. The free month cannot be exchanged for money. <a href="terms-and-conditions.html#brief-referral">Terms</a>.</p></div>
  </details>
  <details open>
    <summary>Your data</summary>
    <div class="faq-answer"><p style="margin:0">We keep your referral count with your Brief subscription and delete it when you unsubscribe. The address of the person you invited is kept with your count only until it is confirmed or dropped, at most 30 days. <a href="privacy-policy.html#brief-referral">Privacy policy</a>.</p></div>
  </details>
</section>
  </div>
</main>''',
        'bread_home': 'Home',
    },
    'sk': {
        'src': 'sk/withdrawal.html', 'out': 'sk/brief-invite.html',
        'old_title': 'Odstúpenie od zmluvy',
        'title': 'Čítajte Virtuse Brief s priateľom',
        'old_desc': 'Odstúpte od kúpy celého reportu Verdict do 14 dní, priamo tu online a bez uvedenia dôvodu. Poučenie a vzorový formulár.',
        'desc': 'Virtuse Brief: jeden e-mail len o Bitcoine každý pondelok. Prihláste sa cez priateľa alebo si vyžiadajte vlastný odkaz: 3 priatelia, ktorí ostanú prihlásení, = mesiac Virtuse CFO zadarmo.',
        'main': '''<main class="wrap" id="top">
  <div class="buy-hero2 lg-hero"><h1>Čítajte Brief <span>s priateľom</span></h1>
  <p class="sp-lead">Virtuse Brief je jeden e-mail každý pondelok. Len Bitcoin, žiadne tokeny, žiadne PR.</p></div>
  <div class="wd-card" id="join">
    <div class="k"><span class="bi-ref-on">Dostali ste pozvánku</span><span class="bi-ref-off">Virtuse Brief</span></div>
    <h2>Odoberajte Brief</h2>
    <p>Každý pondelok: týždeň v Bitcoine, čísla za ním a čo znamenajú pre váš plán. Odhlásite sa jedným klikom.</p>
    <form class="wd-form" id="biJoin" novalidate>
      <label>Váš e-mail<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="wd-btn" type="submit">Odoberať Brief</button>
    </form>
    <div class="wd-msg" id="biJoinMsg" aria-live="polite"></div>
    <p class="wd-ok" id="biJoinOk" role="status" hidden></p>
    <p class="bi-fine">Adresu použijeme len na posielanie Briefu. <a href="privacy-policy.html#brief-referral">Zásady ochrany súkromia</a>.</p>
  </div>
  <div class="wd-card bi-card2" id="link">
    <div class="k">Brief už čítate?</div>
    <h2>Vyžiadajte si vlastný odkaz</h2>
    <p>Každí 3 ľudia, ktorí sa prihlásia cez váš odkaz a ostanú prihlásení 7 dní, vám prinesú jeden mesiac Virtuse CFO zadarmo. Odkaz a váš počet pošleme na adresu, na ktorú Brief dostávate.</p>
    <form class="wd-form" id="biLink" novalidate>
      <label>E-mail, na ktorý dostávate Brief<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="wd-btn bi-btn2" type="submit">Pošlite mi môj odkaz</button>
    </form>
    <div class="wd-msg" id="biLinkMsg" aria-live="polite"></div>
    <p class="wd-ok" id="biLinkOk" role="status" hidden></p>
  </div>
<div class="legacy">
<section class="faq-section" id="rules">
  <div class="sec-label">Ako to funguje</div>
  <details open>
    <summary>Čo sa počíta ako odporúčanie</summary>
    <div class="faq-answer"><p style="margin:0">Človek, ktorý sa prihlási cez váš odkaz s adresou, ktorá predtým nebola v zozname Briefu, a o 7 dní je stále prihlásený. Vaša vlastná adresa ani adresy prihlásené už predtým sa nepočítajú a každá adresa sa započíta len raz.</p></div>
  </details>
  <details open>
    <summary>Odmena</summary>
    <div class="faq-answer"><p style="margin:0">Každé 3 potvrdené odporúčania = jeden mesiac Virtuse CFO zadarmo (mesačný plán, inak 9 €). Pošleme vám jednorazový kód, ktorý zadáte pri platbe. Ak kód nie je možné vytvoriť hneď, mesiac zadarmo ostáva rezervovaný a kód príde e-mailom neskôr. Mesiac zadarmo nie je možné vymeniť za peniaze. <a href="terms-and-conditions.html#brief-referral">Podmienky</a>.</p></div>
  </details>
  <details open>
    <summary>Vaše údaje</summary>
    <div class="faq-answer"><p style="margin:0">Počet vašich odporúčaní uchovávame spolu s odberom Briefu a pri odhlásení ho vymažeme. Adresu pozvaného človeka držíme pri vašom počte len do potvrdenia alebo vyradenia, najviac 30 dní. <a href="privacy-policy.html#brief-referral">Zásady ochrany súkromia</a>.</p></div>
  </details>
</section>
  </div>
</main>''',
        'bread_home': 'Domov',
    },
}

CSS = '''<style>
.bi-ref-on{display:none}html.bi-invited .bi-ref-on{display:inline}html.bi-invited .bi-ref-off{display:none}
.bi-fine{font-size:13px;margin:16px 0 0!important}.bi-fine a{color:inherit}
.bi-card2{border-color:rgba(255,255,255,.12)}
.bi-btn2{background:transparent;color:var(--text,#e6edf3);border:1px solid rgba(255,255,255,.28)}
</style>
'''

def one(old, new, s, label):
    n = s.count(old)
    if n < 1:
        sys.exit(f'{label}: marker not found: {old[:80]!r}')
    return s.replace(old, new)

def build(lang, c):
    s = open(os.path.join(SITE, c['src']), encoding='utf-8').read()
    s = one(c['old_title'] + ' | Virtuse', c['title'] + ' | Virtuse', s, 'title')
    s = one(c['old_desc'], c['desc'], s, 'description')
    s = one('"name": "' + c['old_title'] + '"', '"name": "' + c['title'] + '"', s, 'breadcrumb')
    # Self links only (hreflang, canonical, og:url, breadcrumb, language menus). The footer's
    # legal link to the withdrawal page stays.
    s = '\n'.join(l.replace('withdrawal.html', 'brief-invite.html') if re.search(r'hreflang|canonical|og:url|"item"', l) else l for l in s.split('\n'))
    s = re.sub(r'<main class="wrap" id="top">.*?</main>', lambda m: c['main'], s, count=1, flags=re.S)
    s = one('<script src="/brief-invite.js?v=1" defer></script>', f'<script src="/brief-invite.js?v={JS_V}" defer></script>', s.replace('/withdrawal.js?v=1', '/brief-invite.js?v=1'), 'script')
    idx = s.rfind('</style>', 0, s.index('</head>'))
    s = s[:idx + len('</style>\n')] + CSS + s[idx + len('</style>\n'):]
    main = re.search(r'<main.*?</main>', s, re.S).group(0)
    head = s[:s.index('</head>')]
    assert 'withdraw' not in (main + head).lower() and 'Odstúp' not in main + head, f'{lang}: leftover withdrawal text'
    open(os.path.join(SITE, c['out']), 'w', encoding='utf-8').write(s)
    print('wrote', c['out'])

for lang, c in PAGES.items():
    build(lang, c)
