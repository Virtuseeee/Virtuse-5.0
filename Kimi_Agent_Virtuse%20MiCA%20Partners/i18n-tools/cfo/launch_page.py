#!/usr/bin/env python3
"""Virtuse CFO landing page for the launch (EN + SK), 2026-12-02.

Rewrites the body of cfo.html and sk/cfo.html so the page promises only what
the app at /cfo/ does: wealth overview, portfolio, transactions, a rough Slovak
tax estimate, goals, Radar and the vault for free; AI answers and the bank
connection with the subscription. The old body (fee audit demo with a partner
comparison, alerts, 13-country tax summary, inheritance pack, waitlists) is
replaced. Head styles, nav and footer stay. Idempotent: run again after editing
the texts below. The other eight languages keep the old waitlist page.

    python3 i18n-tools/cfo/launch_page.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

T = {
    'en': dict(
        file='cfo.html', app='cfo/', verdict='verdict.html', terms='terms-and-conditions.html#cfo-subscription',
        privacy='privacy-policy.html#verdict-cfo', withdrawal='withdrawal.html',
        title='Virtuse CFO: your wealth in one place | Virtuse',
        desc='Virtuse CFO shows your net worth, portfolio, transactions and a rough tax estimate from your own data. It calculates on your device. Read-only.',
        eyebrow='Virtuse CFO',
        h1='All your wealth in one place.', h1b='Calculated on your device, from your own files.',
        sub='Virtuse CFO reads exports from exchanges and brokers and the numbers you type in. It shows your net worth, portfolio, transactions and a rough tax estimate. It does not buy, sell or recommend anything.',
        cta='Open Virtuse CFO', cta_note='Free, no account. Sample data is ready; you add your own from a file.',
        card_top='In the app', card_tag='runs in your browser',
        card=['Overview: net worth, assets, cash and debts', 'Portfolio: Bitcoin, stocks and ETFs at today\'s prices', 'Transactions and fees from your own exports', 'Tax: a rough estimate for Slovakia, Bitcoin only', 'Goals and Radar: rules you set yourself', 'Vault: your profile encrypted on your device'],
        card_note='Imports: Kraken, Interactive Brokers, Trading 212, XTB and bank statements in CSV. Other holdings can be typed in.',
        price_h='Free app.', price_hb='A subscription for the two parts that need a server.',
        price_sub='Everything that is calculated on your device is free and needs no account. AI answers and the bank connection run through our server, so they come with the subscription.',
        monthly='Monthly', yearly='Yearly', yearly_i='2 months free',
        p1_layer='Free', p1_name='Virtuse CFO', p1_price='€0', p1_small='no account', p1_for='Your numbers, calculated on your device.',
        p1=['Overview of net worth, assets, cash and debts', 'Portfolio and transactions from your exports', 'Rough tax estimate (Slovakia, Bitcoin)', 'Goals and Radar with your own rules', 'Encrypted vault on your device'],
        p2_layer='Subscription', p2_name='Virtuse CFO with a subscription', p2_m='€9', p2_ms='/ month', p2_y='€90', p2_ys='/ year',
        p2_for_m='Or €90 a year, 2 months free.', p2_for_y='That is €7.50 a month when paid yearly.',
        p2=['Everything in the free app', 'AI answers to questions about your numbers', 'Bank account connection, read-only: in test mode for now, real banks follow once our provider Enable Banking activates them', 'Cancel any time in the app'],
        p2_cta='Subscribe in the app',
        p3_layer='Separate tool', p3_name='Verdict', p3_price='€0', p3_small='full report €14 once', p3_for='A readiness score for one Bitcoin plan.',
        p3=['Six areas, a score from 0 to 100', 'No account', 'Full report as a PDF, one payment', 'Not advice, recommends nothing'],
        p3_cta='Open Verdict',
        terms_k='Subscription terms',
        a1='Cancel any time', a1p='In the app, under Subscription. Access stays until the end of the paid period.',
        a2='14-day EU right of withdrawal', a2p='Your statutory right to withdraw from the contract applies.',
        a3='Card payment through Stripe', a3p='The invoice comes by email.',
        a4='No account', a4p='You get a subscription key by email and paste it into the app.',
        terms_fine='Prices include VAT.', terms_link='Terms and conditions', wd_link='Withdrawal form',
        ask_h='Ask your CFO.', ask_hb='Answers from your own numbers.',
        chat_head='Ask your CFO', chat_tag='your data only',
        q1='How much did I pay in fees this year?', a1c='In 2026 you paid €449 in fees on purchases of €43,000, which is 1.04%.', a1s='Source: your imported transactions, calculated on this device. Sample numbers.',
        q2='Should I buy more before the end of the year?', a2c='That is a decision about when to buy, so I cannot answer it. Your numbers show this: in 2026 you bought every month, €3,580 on average. A licensed adviser can help with timing.', a2s='Virtuse CFO explains your data. It gives no investment or tax advice.',
        disclose='Common questions are answered by a calculation on your device. Others go to an AI model (part of the subscription) together with rounded totals; its answers are labelled and can contain errors. It does not recommend what to do.',
        s1='Grounded', s1p='Every answer says which of your data it comes from.',
        s2='Private', s2p='The AI gets your question and rounded totals. Not your transactions, names, dates or addresses.',
        s3='Bounded', s3p='It declines questions about buying, selling, holding and timing, every time, and you can see it.',
        tiles_h='What you see in the app.', tiles_hb='Four views, the same numbers.',
        t1='Wealth overview', t1p='Net worth, assets, cash and debts, and how they changed.', t1k='Calculated', t1v='On your device',
        t2='Portfolio and transactions', t2p='Bitcoin, stocks and ETFs at today\'s prices; every movement with its fee.', t2k='Prices', t2v='Updated daily',
        t3='Tax estimate', t3p='A rough estimate for a Slovak tax resident, Bitcoin only. Check it with a tax adviser.', t3k='Country', t3v='Slovakia',
        t4='Goals and Radar', t4p='Goals and rules you set yourself. Radar shows when one of them is met.', t4k='Rules', t4v='Your own',
        proof_h='This is everything that leaves your device.', proof_hb='Open the Network tab and check.',
        code_free_c='// free app', code_free='// nothing about you. The app only downloads the price list.',
        code_paid_c='// AI answer (subscription): your question and rounded totals', code_never='// never: transactions, symbols, names, dates, addresses, exact amounts',
        proof_bank='When you connect a bank, balances and transactions go from the bank through the Virtuse server to your device. The server signs the request and stores nothing.',
        limits_h='What it cannot do.', limits_hb='On purpose.',
        l1='Move money.', l1p='No keys, no coins, no euros. Always read-only.',
        l2='Place orders.', l2p='Buying and selling happen at your own exchange or broker.',
        l3='Tell you whether to buy or sell.', l3p='Questions about buying, selling, holding and timing are declined.',
        faq_h='Customer', faq_hb='questions.',
        faq=[
            ('What is Virtuse CFO?', 'An app that puts your wealth in one place: Bitcoin, stocks and ETFs, cash and debts. It reads exports from exchanges and brokers and the numbers you type in, and calculates everything in your browser. It is read-only: it does not buy, sell or move anything.'),
            ('What does it cost?', 'The app is free. A subscription costs €9 a month or €90 a year and adds AI answers and the bank account connection. Prices include VAT. You subscribe in the app, on the Data and privacy page.'),
            ('Do I need an account?', 'No. The app has no accounts. After paying you get a subscription key by email and paste it into the app; that is how it knows the subscription is paid.'),
            ('Where is my data?', 'On your device. You can save your profile encrypted with a passphrase only you know. If you lose the passphrase, we cannot recover the data, because we never have it.'),
            ('What is sent to the AI?', 'Your question and rounded totals, such as net worth and the share of each asset class. No transactions, names, dates, addresses or exact amounts. Details are in the <a href="{privacy}">Privacy policy</a>.'),
            ('How does the bank connection work?', 'Through Enable Banking, a licensed provider of account information, read-only. You approve the access at your bank. For now the connection runs in test mode with test banks; real banks follow once the provider activates them. You can import a bank statement from a CSV file at any time.'),
            ('Which exchanges and brokers can I import?', 'Kraken, Interactive Brokers, Trading 212, XTB and bank statements in CSV. Other holdings, such as property or a loan, can be typed in.'),
            ('How do I get my export from Kraken?', 'On kraken.com click the profile icon at the top right and choose <b>Documents</b>. Under Exports click <b>Create export</b>, choose <b>Ledgers</b>, set the start and end date, choose <b>CSV</b> and click Generate. The file appears in the same list when it is ready. Choose Ledgers, not Trades: it holds every fee and your instant buys. <a href="https://support.kraken.com/articles/208267878-how-to-export-your-account-history" rel="noopener" target="_blank">Kraken\'s guide</a>'),
            ('How do I cancel the subscription?', 'In the app under Subscription, Manage. It opens Stripe\'s page where you cancel, change the card or download invoices. Access stays until the end of the paid period. Within 14 days of the purchase you can also withdraw from the contract with the <a href="{withdrawal}">withdrawal form</a>.'),
            ('Is this investment or tax advice?', 'No. Virtuse CFO shows facts and calculations from your own numbers. It does not say what to buy, sell or hold. The tax figure is a rough estimate for a Slovak tax resident and for Bitcoin only; check it with a tax adviser.'),
        ],
        legal='Virtuse CFO is read-only software that calculates on your device. Virtuse does not hold private keys, bitcoin or money, does not place or route orders and gives no investment, tax or legal advice. Tax figures are a rough estimate.',
    ),
    'sk': dict(
        file='sk/cfo.html', app='../cfo/', verdict='verdict.html', terms='terms-and-conditions.html#cfo-subscription',
        privacy='privacy-policy.html#verdict-cfo', withdrawal='withdrawal.html',
        title='Virtuse CFO: váš majetok na jednom mieste | Virtuse',
        desc='Virtuse CFO ukáže čistý majetok, portfólio, transakcie a približný odhad dane z vašich vlastných údajov. Počíta vo vašom zariadení. Iba na čítanie.',
        eyebrow='Virtuse CFO',
        h1='Celý váš majetok na jednom mieste.', h1b='Počíta sa vo vašom zariadení, z vašich vlastných súborov.',
        sub='Virtuse CFO číta exporty z búrz a od brokerov a čísla, ktoré zadáte. Ukáže čistý majetok, portfólio, transakcie a približný odhad dane. Nič nekupuje, nepredáva ani neodporúča.',
        cta='Otvoriť Virtuse CFO', cta_note='Zadarmo a bez účtu. Ukážkové údaje sú pripravené, vlastné pridáte zo súboru.',
        card_top='V aplikácii', card_tag='beží vo vašom prehliadači',
        card=['Prehľad: čistý majetok, majetok, hotovosť a dlhy', 'Portfólio: Bitcoin, akcie a ETF v dnešných cenách', 'Transakcie a poplatky z vašich vlastných exportov', 'Dane: približný odhad pre Slovensko, len Bitcoin', 'Ciele a Radar: pravidlá, ktoré si nastavíte sami', 'Trezor: váš profil zašifrovaný vo vašom zariadení'],
        card_note='Import: Kraken, Interactive Brokers, Trading 212, XTB a bankové výpisy v CSV. Ostatný majetok zadáte ručne.',
        price_h='Aplikácia zadarmo.', price_hb='Predplatné pre dve časti, ktoré potrebujú server.',
        price_sub='Všetko, čo sa počíta vo vašom zariadení, je zadarmo a bez účtu. Odpovede umelej inteligencie a pripojenie banky idú cez náš server, preto sú súčasťou predplatného.',
        monthly='Mesačne', yearly='Ročne', yearly_i='2 mesiace zadarmo',
        p1_layer='Zadarmo', p1_name='Virtuse CFO', p1_price='0 €', p1_small='bez účtu', p1_for='Vaše čísla, vypočítané vo vašom zariadení.',
        p1=['Prehľad čistého majetku, majetku, hotovosti a dlhov', 'Portfólio a transakcie z vašich exportov', 'Približný odhad dane (Slovensko, Bitcoin)', 'Ciele a Radar s vlastnými pravidlami', 'Šifrovaný trezor vo vašom zariadení'],
        p2_layer='Predplatné', p2_name='Virtuse CFO s predplatným', p2_m='9 €', p2_ms='/ mesiac', p2_y='90 €', p2_ys='/ rok',
        p2_for_m='Alebo 90 € ročne, 2 mesiace zadarmo.', p2_for_y='To je 7,50 € mesačne pri ročnej platbe.',
        p2=['Všetko z aplikácie zadarmo', 'Odpovede umelej inteligencie na otázky o vašich číslach', 'Pripojenie bankového účtu, len na čítanie: zatiaľ v skúšobnom režime, skutočné banky pribudnú po aktivácii u poskytovateľa Enable Banking', 'Zrušenie kedykoľvek v aplikácii'],
        p2_cta='Predplatiť v aplikácii',
        p3_layer='Samostatný nástroj', p3_name='Verdict', p3_price='0 €', p3_small='celý report 14 € jednorazovo', p3_for='Skóre pripravenosti jedného plánu s Bitcoinom.',
        p3=['Šesť oblastí, skóre od 0 do 100', 'Bez účtu', 'Celý report ako PDF, jedna platba', 'Nie je to poradenstvo, nič neodporúča'],
        p3_cta='Otvoriť Verdict',
        terms_k='Podmienky predplatného',
        a1='Zrušenie kedykoľvek', a1p='V aplikácii v časti Predplatné. Prístup zostane do konca zaplateného obdobia.',
        a2='14-dňové právo na odstúpenie v EÚ', a2p='Platí vaše zákonné právo odstúpiť od zmluvy.',
        a3='Platba kartou cez Stripe', a3p='Faktúra príde e-mailom.',
        a4='Bez účtu', a4p='E-mailom dostanete kľúč predplatného a vložíte ho do aplikácie.',
        terms_fine='Ceny sú vrátane DPH.', terms_link='Obchodné podmienky', wd_link='Formulár na odstúpenie',
        ask_h='Opýtajte sa svojho CFO.', ask_hb='Odpovede z vašich vlastných čísel.',
        chat_head='Opýtajte sa svojho CFO', chat_tag='iba vaše dáta',
        q1='Koľko som tento rok zaplatil na poplatkoch?', a1c='V roku 2026 ste na poplatkoch zaplatili 449 € pri nákupoch za 43 000 €, čo je 1,04 %.', a1s='Zdroj: vaše importované transakcie, vypočítané v tomto zariadení. Ukážkové čísla.',
        q2='Mám pred koncom roka kúpiť viac?', a2c='To je rozhodnutie o tom, kedy kúpiť, preto naň neodpoviem. Vaše čísla ukazujú toto: v roku 2026 ste nakupovali každý mesiac, v priemere za 3 580 €. S načasovaním vám môže pomôcť licencovaný poradca.', a2s='Virtuse CFO vysvetľuje vaše dáta. Neposkytuje investičné ani daňové poradenstvo.',
        disclose='Na bežné otázky odpovedá výpočet vo vašom zariadení. Ostatné idú umelej inteligencii (súčasť predplatného) spolu so zaokrúhlenými súčtami; jej odpovede sú označené a môžu obsahovať chyby. Neodporúča, čo urobiť.',
        s1='Podložené', s1p='Každá odpoveď uvádza, z ktorých vašich údajov vychádza.',
        s2='Súkromné', s2p='Umelá inteligencia dostane otázku a zaokrúhlené súčty. Transakcie, názvy, dátumy ani adresy nie.',
        s3='Ohraničené', s3p='Otázky na nákup, predaj, držanie a načasovanie odmietne, zakaždým, a vidíte to.',
        tiles_h='Čo v aplikácii uvidíte.', tiles_hb='Štyri pohľady, tie isté čísla.',
        t1='Prehľad majetku', t1p='Čistý majetok, majetok, hotovosť a dlhy a ako sa zmenili.', t1k='Počíta sa', t1v='Vo vašom zariadení',
        t2='Portfólio a transakcie', t2p='Bitcoin, akcie a ETF v dnešných cenách; každý pohyb aj s poplatkom.', t2k='Ceny', t2v='Denne nové',
        t3='Odhad dane', t3p='Približný odhad pre daňového rezidenta Slovenska, len pre Bitcoin. Overte si ho u daňového poradcu.', t3k='Krajina', t3v='Slovensko',
        t4='Ciele a Radar', t4p='Ciele a pravidlá si nastavíte sami. Radar ukáže, keď niektoré platí.', t4k='Pravidlá', t4v='Vaše vlastné',
        proof_h='Toto je všetko, čo opustí vaše zariadenie.', proof_hb='Otvorte kartu Sieť a skontrolujte to.',
        code_free_c='// aplikácia zadarmo', code_free='// nič o vás. Aplikácia si sťahuje len cenník.',
        code_paid_c='// odpoveď umelej inteligencie (predplatné): vaša otázka a zaokrúhlené súčty', code_never='// nikdy: transakcie, symboly, názvy, dátumy, adresy, presné sumy',
        proof_bank='Keď pripojíte banku, zostatky a transakcie idú z banky cez server Virtuse do vášho zariadenia. Server požiadavku podpíše a nič neukladá.',
        limits_h='Čo nedokáže.', limits_hb='Zámerne.',
        l1='Presúvať peniaze.', l1p='Žiadne kľúče, žiadne mince, žiadne eurá. Vždy iba na čítanie.',
        l2='Zadávať príkazy.', l2p='Nákup a predaj prebiehajú na vašej vlastnej burze alebo u vášho brokera.',
        l3='Hovoriť vám, či kúpiť alebo predať.', l3p='Otázky na nákup, predaj, držanie a načasovanie odmietne.',
        faq_h='Otázky', faq_hb='zákazníkov.',
        faq=[
            ('Čo je Virtuse CFO?', 'Aplikácia, ktorá dá váš majetok na jedno miesto: Bitcoin, akcie a ETF, hotovosť a dlhy. Číta exporty z búrz a od brokerov a čísla, ktoré zadáte, a všetko počíta vo vašom prehliadači. Je iba na čítanie: nič nekupuje, nepredáva ani nepresúva.'),
            ('Koľko to stojí?', 'Aplikácia je zadarmo. Predplatné stojí 9 € mesačne alebo 90 € ročne a pridáva odpovede umelej inteligencie a pripojenie bankového účtu. Ceny sú vrátane DPH. Predplatíte si ho v aplikácii na stránke Údaje a súkromie.'),
            ('Potrebujem účet?', 'Nie. Aplikácia nemá účty. Po platbe dostanete e-mailom kľúč predplatného a vložíte ho do aplikácie; podľa neho aplikácia spozná, že je predplatné zaplatené.'),
            ('Kde sú moje údaje?', 'Vo vašom zariadení. Profil si môžete uložiť zašifrovaný heslom, ktoré poznáte len vy. Ak heslo stratíte, údaje neobnovíme, pretože ich nikdy nemáme.'),
            ('Čo sa posiela umelej inteligencii?', 'Vaša otázka a zaokrúhlené súčty, napríklad čistý majetok a podiel jednotlivých tried majetku. Žiadne transakcie, názvy, dátumy, adresy ani presné sumy. Podrobnosti sú v dokumente <a href="{privacy}">Ochrana osobných údajov</a>.'),
            ('Ako funguje pripojenie banky?', 'Cez Enable Banking, licencovaného poskytovateľa informácií o účte, len na čítanie. Prístup potvrdíte vo svojej banke. Zatiaľ beží pripojenie v skúšobnom režime s testovacími bankami; skutočné banky pribudnú po aktivácii u poskytovateľa. Bankový výpis môžete kedykoľvek načítať zo súboru CSV.'),
            ('Z ktorých búrz a od ktorých brokerov viem načítať údaje?', 'Kraken, Interactive Brokers, Trading 212, XTB a bankové výpisy v CSV. Ostatný majetok, napríklad nehnuteľnosť alebo úver, zadáte ručne.'),
            ('Ako získam export z Krakenu?', 'Na kraken.com kliknite vpravo hore na ikonu profilu a vyberte <b>Documents</b>. V časti Exports kliknite na <b>Create export</b>, vyberte <b>Ledgers</b>, nastavte dátum začiatku a konca, zvoľte <b>CSV</b> a kliknite na Generate. Súbor sa objaví v tom istom zozname, keď bude pripravený. Vyberte Ledgers, nie Trades: obsahuje každý poplatok aj vaše okamžité nákupy. <a href="https://support.kraken.com/articles/208267878-how-to-export-your-account-history" rel="noopener" target="_blank">Návod od Krakenu</a>'),
            ('Ako zruším predplatné?', 'V aplikácii v časti Predplatné, Spravovať. Otvorí sa stránka Stripe, kde predplatné zrušíte, zmeníte kartu alebo si stiahnete faktúry. Prístup zostane do konca zaplateného obdobia. Do 14 dní od nákupu môžete od zmluvy aj odstúpiť cez <a href="{withdrawal}">formulár na odstúpenie</a>.'),
            ('Ide o investičné alebo daňové poradenstvo?', 'Nie. Virtuse CFO ukazuje fakty a výpočty z vašich vlastných čísel. Nehovorí, čo kúpiť, predať alebo držať. Daňový údaj je približný odhad pre daňového rezidenta Slovenska a len pre Bitcoin; overte si ho u daňového poradcu.'),
        ],
        legal='Virtuse CFO je softvér iba na čítanie, ktorý počíta vo vašom zariadení. Virtuse nedrží súkromné kľúče, bitcoin ani peniaze, nezadáva ani neposiela príkazy a neposkytuje investičné, daňové ani právne poradenstvo. Daňové údaje sú približný odhad.',
    ),
}

AI_SAMPLE = '''{
  <span class="k2">"country"</span>: <span class="str">"SK"</span>,
  <span class="k2">"net_worth_eur"</span>: <span class="n">212000</span>,
  <span class="k2">"class_pct"</span>: { <span class="k2">"bitcoin"</span>: <span class="n">38</span>, <span class="k2">"etf"</span>: <span class="n">27</span>, <span class="k2">"cash"</span>: <span class="n">35</span> },
  <span class="k2">"btc"</span>: { <span class="k2">"held_btc"</span>: <span class="n">0.95</span>, <span class="k2">"fee_pct"</span>: <span class="n">1.04</span> }
}'''


def body(t):
    li = lambda items: ''.join(f'<li>{x}</li>' for x in items)
    faq = ''.join(
        f'<details{" open" if i == 0 else ""}><summary>{q}</summary><p>{a.format(privacy=t["privacy"], withdrawal=t["withdrawal"])}</p></details>\n      '
        for i, (q, a) in enumerate(t['faq']))
    steps = ''.join(f'\n        <li class="done">{x}</li>' for x in t['card'])
    return f'''
  <!-- cfo-launch:start (i18n-tools/cfo/launch_page.py) -->
  <style>#top .tiles .tile p {{ display: block; -webkit-line-clamp: unset; overflow: visible; }}</style>
  <section id="app">
  <div class="c-hero">
    <div>
      <div class="eyebrow">{t['eyebrow']}</div>
      <h1 class="audit-h">{t['h1']} <span>{t['h1b']}</span></h1>
      <p class="sub">{t['sub']}</p>
      <div class="hero-ctas"><a class="btn btn-primary" href="{t['app']}" data-cta="cfo_open">{t['cta']}</a></div>
      <p class="wait-note" style="margin-top:14px">{t['cta_note']}</p>
    </div>
    <div class="demo" aria-label="{t['card_top']}">
      <div class="demo-top">{t['card_top']} <span class="tag">{t['card_tag']}</span></div>
      <ol class="steps" style="margin-top:0">{steps}
      </ol>
      <p class="sample" style="margin-top:18px">{t['card_note']}</p>
    </div>
  </div>
  </section>

  <section id="pricing">
    <div class="sec-head">
      <h2>{t['price_h']} <span>{t['price_hb']}</span></h2>
      <p class="sec-sub">{t['price_sub']}</p>
    </div>
    <div class="billing" role="tablist" aria-label="{t['monthly']} / {t['yearly']}">
      <button type="button" role="tab" aria-selected="true" data-bill="m">{t['monthly']}</button>
      <button type="button" role="tab" aria-selected="false" data-bill="y">{t['yearly']} <i>{t['yearly_i']}</i></button>
    </div>
    <div class="plans3">
      <div class="plan">
        <span class="layer">{t['p1_layer']}</span>
        <h3>{t['p1_name']}</h3>
        <div class="price">{t['p1_price']} <small>{t['p1_small']}</small></div>
        <p class="for">{t['p1_for']}</p>
        <ul>{li(t['p1'])}</ul>
        <a class="btn btn-ghost" href="{t['app']}" data-cta="cfo_open_free">{t['cta']}</a>
      </div>
      <div class="plan pro">
        <span class="layer">{t['p2_layer']}</span>
        <h3>{t['p2_name']}</h3>
        <div class="price"><span data-m>{t['p2_m']} <small>{t['p2_ms']}</small></span><span data-y hidden>{t['p2_y']} <small>{t['p2_ys']}</small></span></div>
        <p class="for"><span data-m>{t['p2_for_m']}</span><span data-y hidden>{t['p2_for_y']}</span></p>
        <ul>{li(t['p2'])}</ul>
        <a class="btn btn-primary" href="{t['app']}#data" data-cta="cfo_subscribe">{t['p2_cta']}</a>
      </div>
      <div class="plan">
        <span class="layer">{t['p3_layer']}</span>
        <h3>{t['p3_name']}</h3>
        <div class="price">{t['p3_price']} <small>{t['p3_small']}</small></div>
        <p class="for">{t['p3_for']}</p>
        <ul>{li(t['p3'])}</ul>
        <a class="btn btn-ghost" href="{t['verdict']}">{t['p3_cta']}</a>
      </div>
    </div>
    <div class="terms">
      <p class="terms-k">{t['terms_k']}</p>
      <div class="assure-row">
        <span class="ic ic-muted"><b>{t['a1']}</b>{t['a1p']}</span>
        <span class="ic ic-blue"><b>{t['a2']}</b>{t['a2p']}</span>
        <span class="ic ic-orange"><b>{t['a3']}</b>{t['a3p']}</span>
        <span class="ic ic-green"><b>{t['a4']}</b>{t['a4p']}</span>
      </div>
      <p class="terms-fine">{t['terms_fine']} <a href="{t['terms']}" style="color:inherit">{t['terms_link']}</a> · <a href="{t['withdrawal']}" style="color:inherit">{t['wd_link']}</a></p>
    </div>
  </section>

  <section id="ask">
    <div class="sec-head">
      <h2>{t['ask_h']} <span>{t['ask_hb']}</span></h2>
    </div>
    <div class="ask">
      <div class="chat-panel">
        <div class="chat-head"><b>{t['chat_head']}</b><span class="tag">{t['chat_tag']}</span></div>
        <div class="chat">
          <div class="msg q">{t['q1']}</div>
          <div class="msg a">{t['a1c']}<small>{t['a1s']}</small></div>
          <div class="msg q">{t['q2']}</div>
          <div class="msg a decline">{t['a2c']}<small>{t['a2s']}</small></div>
        </div>
        <p class="disclose">{t['disclose']}</p>
      </div>
      <div class="ask-side">
        <div><b>{t['s1']}</b><p>{t['s1p']}</p></div>
        <div><b>{t['s2']}</b><p>{t['s2p']}</p></div>
        <div><b>{t['s3']}</b><p>{t['s3p']}</p></div>
      </div>
    </div>
  </section>

  <section>
    <div class="sec-head">
      <h2>{t['tiles_h']} <span>{t['tiles_hb']}</span></h2>
    </div>
    <div class="tiles t2">
      <div class="tile" style="--c: var(--orange)"><h3>{t['t1']}</h3><p>{t['t1p']}</p><div class="meta"><span>{t['t1k']}</span><b>{t['t1v']}</b></div></div>
      <div class="tile" style="--c: var(--purple)"><h3>{t['t2']}</h3><p>{t['t2p']}</p><div class="meta"><span>{t['t2k']}</span><b>{t['t2v']}</b></div></div>
      <div class="tile" style="--c: var(--blue)"><h3>{t['t3']}</h3><p>{t['t3p']}</p><div class="meta"><span>{t['t3k']}</span><b>{t['t3v']}</b></div></div>
      <div class="tile" style="--c: var(--teal)"><h3>{t['t4']}</h3><p>{t['t4p']}</p><div class="meta"><span>{t['t4k']}</span><b>{t['t4v']}</b></div></div>
    </div>
  </section>

  <section>
    <div class="sec-head">
      <h2>{t['proof_h']} <span>{t['proof_hb']}</span></h2>
    </div>
    <div class="proof">
<pre class="code code-free"><span class="c">{t['code_free_c']}</span>
<span class="c ok">{t['code_free']}</span></pre>
<pre class="code code-paid"><span class="c">{t['code_paid_c']}</span>
{AI_SAMPLE}
<span class="c bad">{t['code_never']}</span></pre>
    </div>
    <p class="sec-sub" style="margin-top:18px">{t['proof_bank']}</p>
  </section>

  <section class="vd-limits">
    <h2>{t['limits_h']} <span>{t['limits_hb']}</span></h2>
    <ul><li><b>{t['l1']}</b> {t['l1p']}</li><li><b>{t['l2']}</b> {t['l2p']}</li><li><b>{t['l3']}</b> {t['l3p']}</li></ul>
  </section>

  <section id="faq">
    <div class="sec-head faq-head">
      <h2>{t['faq_h']} <span>{t['faq_hb']}</span></h2>
    </div>
    <div class="faq">
      {faq.rstrip()}
    </div>
  </section>
  <!-- cfo-launch:end -->

'''


SCRIPT = '''<script>
(function () {
  var bills = document.querySelectorAll('.billing [data-bill]');
  bills.forEach(function (b) { b.addEventListener('click', function () {
    var y = b.dataset.bill === 'y';
    bills.forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    document.querySelectorAll('[data-m]').forEach(function (e) { e.hidden = y; });
    document.querySelectorAll('[data-y]').forEach(function (e) { e.hidden = !y; });
  }); });
})();
</script>'''


def run(lang):
    t = T[lang]
    p = ROOT / t['file']
    s = p.read_text(encoding='utf-8')
    a = s.index('<main class="wrap" id="top">') + len('<main class="wrap" id="top">')
    b = s.index('<!-- brief-d-cta:start -->')
    b = s.rfind('\n', 0, b) + 1
    s = s[:b] + '    ' + s[b:].lstrip(' ')
    s = s[:a] + '\n' + body(t) + s[b:]
    # the demo script (first <script> after </main>) -> billing toggle only
    m = re.search(r'<script>\n\(function \(\) \{\n  var (?:reduce|bills)[\s\S]*?</script>', s[s.index('</main>'):])
    assert m, 'demo script not found'
    off = s.index('</main>')
    s = s[:off + m.start()] + SCRIPT + s[off + m.end():]
    s = re.sub(r'<title>[^<]*</title>', f'<title>{t["title"]}</title>', s, count=1)
    for pat in (r'(<meta name="description" content=")[^"]*(")', r'(<meta property="og:description" content=")[^"]*(")'):
        s = re.sub(pat, lambda m_: m_.group(1) + t['desc'].replace('"', '&quot;') + m_.group(2), s, count=1)
    s = re.sub(r'(<meta property="og:title" content=")[^"]*(")', lambda m_: m_.group(1) + t['title'] + m_.group(2), s, count=1)
    s = re.sub(r'<p class="legal">[^<]*</p>', f'<p class="legal">{t["legal"]}</p>', s, count=1)
    p.write_text(s, encoding='utf-8')
    print(t['file'], 'ok', len(s))


if __name__ == '__main__':
    for lang in T:
        run(lang)
