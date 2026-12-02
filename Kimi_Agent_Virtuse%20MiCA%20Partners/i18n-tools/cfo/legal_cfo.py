#!/usr/bin/env python3
"""Virtuse CFO in the legal pages (EN + SK), approved by Ras on 2 Dec 2026.

- terms-and-conditions.html: new section 5b "Virtuse CFO subscription" (#cfo-subscription)
- privacy-policy.html section 9: the fee audit and the planned "CFO account" are
  replaced by what the app does (device only, AI answers, bank connection, subscription)
- withdrawal.html: the form also covers the subscription

Applied to the page and to its copy in i18n-tools/legacy/src/, so build_legacy.py
keeps the text. Idempotent. After a run: set a new TERMS_VERSION in
cloudflare-worker/src/features/verdict-pay/domain.js and run
node legal-archive/snapshot.mjs (a Worker test compares the pages with the archive).

    python3 i18n-tools/cfo/legal_cfo.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TD = 'vertical-align:top;padding:10px 12px;border-bottom:1px solid var(--border);'

TERMS = {
    'sk': ('5b. Predplatné Virtuse CFO', [
        ('Čo je Virtuse CFO', 'Virtuse CFO je softvér, ktorý vo vašom prehliadači počíta prehľad majetku z údajov, ktoré doň vložíte. Aplikácia je zadarmo a bez účtu. Ukazuje fakty a výpočty z vašich čísel. Neposkytuje investičné, daňové ani právne poradenstvo, neodporúča nákup, predaj ani držanie žiadneho aktíva a nezadáva príkazy.'),
        ('Čo pridáva predplatné', 'Predplatné pridáva dve časti, ktoré bežia cez náš server: odpovede umelej inteligencie na otázky o vašich číslach a pripojenie bankového účtu na čítanie cez poskytovateľa Enable Banking. Odpovede umelej inteligencie môžu obsahovať chyby; overte si ich v číslach, ktoré aplikácia ukazuje. Pripojenie banky je dostupné v rozsahu, v akom ho pre vašu banku poskytuje Enable Banking. Do aktivácie u poskytovateľa funguje pripojenie banky len so skúšobnými bankami.'),
        ('Cena a platba', 'Predplatné stojí 9 € mesačne alebo 90 € ročne vrátane DPH. Platí sa kartou cez Stripe. Faktúru dostanete e-mailom. Zmluvu uzatvárate so spoločnosťou Virtuse Wealth Management, a.s., a vzniká úspešnou platbou.'),
        ('Kľúč predplatného', 'Aplikácia nemá používateľské účty. Po platbe dostanete e-mailom kľúč predplatného a vložíte ho do aplikácie. Kľúč nikomu neposielajte: kto ho má, môže používať vaše predplatné. Ak kľúč stratíte, napíšte na <a href="mailto:info@virtuse.com">info@virtuse.com</a> z adresy, ktorou ste platili.'),
        ('Obnovovanie a zrušenie', 'Predplatné sa obnovuje automaticky na ďalší mesiac alebo rok, kým ho nezrušíte. Zrušiť ho môžete kedykoľvek v aplikácii v časti Predplatné, Spravovať, alebo e-mailom na <a href="mailto:info@virtuse.com">info@virtuse.com</a>. Po zrušení zostane prístup do konca zaplateného obdobia; zaplatené obdobie sa nevracia, ak nejde o odstúpenie od zmluvy.'),
        ('14-dňové právo na odstúpenie', 'Ak ste spotrebiteľ, môžete od zmluvy odstúpiť do 14 dní od prvej platby bez udania dôvodu, cez <a href="withdrawal.html">funkciu na odstúpenie</a> alebo e-mailom. Vrátime vám celú zaplatenú sumu do 14 dní rovnakým spôsobom, akým ste platili.'),
        ('Zmena ceny', 'Zmenu ceny oznámime e-mailom najmenej 30 dní vopred. Ak s ňou nesúhlasíte, predplatné môžete zrušiť pred jej účinnosťou.'),
        ('Dostupnosť', 'Odpovede umelej inteligencie majú denný limit otázok na ochranu pred zneužitím. Ak platená časť nefunguje dlhšie než 7 dní po sebe z dôvodu na našej strane, vrátime vám na požiadanie pomernú časť ceny.'),
    ]),
    'en': ('5b. Virtuse CFO subscription', [
        ('What Virtuse CFO is', 'Virtuse CFO is software that calculates an overview of your wealth in your browser from the data you put into it. The app is free and has no accounts. It shows facts and calculations from your numbers. It gives no investment, tax or legal advice, does not recommend buying, selling or holding any asset, and places no orders.'),
        ('What the subscription adds', 'The subscription adds two parts that run through our server: AI answers to questions about your numbers, and a read-only bank account connection through the provider Enable Banking. AI answers can contain errors; check them against the numbers the app shows. The bank connection is available to the extent Enable Banking provides it for your bank. Until the provider activates it, the bank connection works with test banks only.'),
        ('Price and payment', 'The subscription costs €9 a month or €90 a year including VAT. You pay by card through Stripe. The invoice comes by email. Your contract is with Virtuse Wealth Management, a.s., and is formed when the payment succeeds.'),
        ('Subscription key', 'The app has no user accounts. After the payment you get a subscription key by email and paste it into the app. Do not share the key: anyone who has it can use your subscription. If you lose it, write to <a href="mailto:info@virtuse.com">info@virtuse.com</a> from the address you paid with.'),
        ('Renewal and cancelling', 'The subscription renews automatically for another month or year until you cancel. You can cancel any time in the app under Subscription, Manage, or by email to <a href="mailto:info@virtuse.com">info@virtuse.com</a>. After cancelling, access stays until the end of the paid period; the paid period is not refunded unless you withdraw from the contract.'),
        ('14-day right of withdrawal', 'If you are a consumer, you can withdraw from the contract within 14 days of the first payment without giving a reason, through the <a href="withdrawal.html">withdrawal function</a> or by email. We refund the full amount within 14 days by the same payment method.'),
        ('Price changes', 'We announce a price change by email at least 30 days in advance. If you do not agree, you can cancel before it takes effect.'),
        ('Availability', 'AI answers have a daily question limit to prevent abuse. If the paid part does not work for more than 7 days in a row for a reason on our side, we refund a proportionate part of the price on request.'),
    ]),
}

PRIV_LI = {
    'sk': [
        '<strong>Virtuse CFO počíta vo vašom zariadení.</strong> Súbory, ktoré načítate, a čísla, ktoré zadáte, zostávajú vo vašom prehliadači. Profil si môžete uložiť zašifrovaný heslom, ktoré poznáte len vy; my ho nemáme a nevieme ho obnoviť.',
        '<strong>Odpovede umelej inteligencie (predplatné Virtuse CFO).</strong> Keď položíte otázku, na ktorú aplikácia nevie odpovedať výpočtom, pošle sa nášmu serveru vaša otázka a zaokrúhlené súčty: krajina, čistý majetok, majetok a dlhy, podiel tried majetku, súhrn o Bitcoine (množstvo zaokrúhlené na stotiny, hodnota, vložená suma, priemerná nákupná cena, podiel poplatkov, počet nákupov, rok prvého nákupu), súhrn za brokerov, mesačné príjmy a výdavky po kategóriách, odhad dane a plnenie cieľov v percentách. Neposielajú sa transakcie, názvy, symboly, dátumy jednotlivých platieb, čísla účtov, adresy ani presné sumy. Otázku a súčty odovzdáme spoločnosti Anthropic, ktorá odpoveď vytvorí ako náš sprostredkovateľ. My otázky ani odpovede neukladáme. Anthropic ich podľa svojich zverejnených pravidiel vymaže do 30 dní, ak dlhšie uchovanie nevyžaduje zákon alebo vynucovanie jej pravidiel používania, a nepoužíva ich na trénovanie modelov. Do otázky nepíšte mená iných osôb ani čísla účtov.',
        '<strong>Pripojenie banky (predplatné Virtuse CFO).</strong> Banku pripájate cez Enable Banking, licencovaného poskytovateľa služby informovania o účte. Prístup potvrdíte vo svojej banke. Zostatky a transakcie idú z banky cez Enable Banking a náš server do vášho zariadenia. Náš server požiadavku podpíše a údaje neukladá. Banke odovzdávame vašu IP adresu a označenie prehliadača, pretože to vyžadujú pravidlá bánk. Súhlas platí najviac po dobu, ktorú určí banka, a môžete ho kedykoľvek zrušiť v aplikácii (Odpojiť) alebo vo svojej banke.',
        '<strong>Predplatné Virtuse CFO.</strong> Platbu spracúva Stripe; my dostaneme e-mail, krajinu, sumu a stav predplatného, nie číslo karty. Kľúč predplatného je odvodený od čísla predplatného v Stripe a neobsahuje vaše údaje. Aplikácia ho uloží vo vašom prehliadači a posiela ho s platenými požiadavkami. Na serveri si najviac hodinu pamätáme, či je predplatné s daným číslom zaplatené. Kľúč nespájame s vašimi otázkami ani s údajmi z banky.',
    ],
    'en': [
        '<strong>Virtuse CFO calculates on your device.</strong> The files you load and the numbers you type stay in your browser. You can save your profile encrypted with a passphrase only you know; we do not have it and cannot recover it.',
        '<strong>AI answers (Virtuse CFO subscription).</strong> When you ask a question the app cannot answer by calculation, your question and rounded totals are sent to our server: country, net worth, assets and debts, the share of each asset class, a Bitcoin summary (amount rounded to hundredths, value, amount put in, average buy price, fee share, number of buys, year of the first buy), a broker summary, monthly income and spending by category, the tax estimate and goal progress in per cent. No transactions, names, symbols, dates of single payments, account numbers, addresses or exact amounts are sent. We pass the question and the totals to Anthropic, which writes the answer as our processor. We do not store questions or answers. Under its published rules Anthropic deletes them within 30 days unless the law or the enforcement of its usage policy requires longer, and does not use them to train models. Do not put other people\'s names or account numbers into a question.',
        '<strong>Bank connection (Virtuse CFO subscription).</strong> You connect a bank through Enable Banking, a licensed account information service provider. You approve the access at your bank. Balances and transactions go from the bank through Enable Banking and our server to your device. Our server signs the request and stores nothing. We pass your IP address and browser name to the bank because bank rules require it. The consent lasts at most as long as the bank sets, and you can end it any time in the app (Disconnect) or at your bank.',
        '<strong>Virtuse CFO subscription.</strong> Stripe processes the payment; we get your email, country, amount and the subscription state, not the card number. The subscription key is derived from the Stripe subscription number and holds none of your data. The app keeps it in your browser and sends it with paid requests. Our server remembers for at most an hour whether a subscription is paid. We do not link the key to your questions or bank data.',
    ],
}

PRIV_ROWS = {
    'sk': [
        ('Virtuse CFO: aplikácia', 'súbory a čísla, ktoré do nej vložíte', 'výpočet prehľadu majetku', 'spracúva sa len vo vašom zariadení', 'žiadni', 'neukladáme ich; vo vašom zariadení dovtedy, kým ich nevymažete'),
        ('Virtuse CFO: odpovede umelej inteligencie', 'otázka a zaokrúhlené súčty (bez transakcií, názvov, dátumov a presných súm)', 'odpoveď na otázku', 'čl. 6 ods. 1 písm. b) GDPR', 'Cloudflare, Anthropic', 'u nás sa neukladajú; u Anthropic najviac 30 dní, ak zákon alebo vynucovanie jej pravidiel nevyžaduje dlhšie'),
        ('Virtuse CFO: pripojenie banky', 'zostatky a transakcie účtu, ktorý pripojíte; IP adresa a označenie prehliadača pre banku', 'načítanie účtu do vášho zariadenia', 'čl. 6 ods. 1 písm. b) GDPR', 'Cloudflare, Enable Banking, vaša banka', 'u nás sa neukladajú; súhlas najviac po dobu určenú bankou'),
        ('Virtuse CFO: predplatné', 'e-mail, krajina, suma, stav predplatného, kľúč predplatného', 'poskytovanie platenej časti, doručenie kľúča', 'čl. 6 ods. 1 písm. b) GDPR', 'Stripe, Resend, Cloudflare', 'po dobu predplatného; stav na serveri najviac 1 hodinu; platobné a daňové doklady podľa riadku o platbách a účtovníctve'),
    ],
    'en': [
        ('Virtuse CFO: the app', 'the files and numbers you put into it', 'calculating the overview of your wealth', 'processed on your device only', 'none', 'we do not store them; on your device until you delete them'),
        ('Virtuse CFO: AI answers', 'the question and rounded totals (no transactions, names, dates or exact amounts)', 'answering the question', 'Art. 6(1)(b) GDPR', 'Cloudflare, Anthropic', 'not stored by us; at Anthropic at most 30 days unless the law or the enforcement of its usage policy requires longer'),
        ('Virtuse CFO: bank connection', 'balances and transactions of the account you connect; IP address and browser name for the bank', 'loading the account onto your device', 'Art. 6(1)(b) GDPR', 'Cloudflare, Enable Banking, your bank', 'not stored by us; the consent at most as long as the bank sets'),
        ('Virtuse CFO: subscription', 'email, country, amount, subscription state, subscription key', 'providing the paid part, delivering the key', 'Art. 6(1)(b) GDPR', 'Stripe, Resend, Cloudflare', 'for the life of the subscription; the state on the server at most 1 hour; payment and tax records as in the payments and accounting row'),
    ],
}

TRANSFER = {
    'sk': '<li><strong>Anthropic</strong> (Anthropic, PBC, USA; odpovede umelej inteligencie vo Virtuse CFO): prenos sa opiera o štandardné zmluvné doložky, ktoré sú súčasťou zmluvy o spracúvaní údajov spoločnosti Anthropic.</li>',
    'en': '<li><strong>Anthropic</strong> (Anthropic, PBC, USA; AI answers in Virtuse CFO): the transfer relies on the standard contractual clauses that are part of Anthropic\'s data processing addendum.</li>',
}
OLD_LI = {'sk': 'audite poplatkov', 'en': 'fee audit'}
OLD_ROWS = {'sk': ('Audit poplatkov', 'Účet CFO'), 'en': ('Fee audit', 'CFO account')}
WD = {
    'sk': ('Pre celý report Verdict.', 'Pre celý report Verdict a predplatné Virtuse CFO.', ' Pri predplatnom môžete do poľa pre objednávku napísať e-mail, ktorým ste platili.'),
    'en': ('For the Verdict full report.', 'For the Verdict full report and the Virtuse CFO subscription.', ' For the subscription you can put the email you paid with into the order field.'),
}


def terms(s, lang):
    if 'id="cfo-subscription"' in s:
        s = re.sub(r'<section class="faq-section" id="cfo-subscription">.*?</section>\n\n', '', s, flags=re.S)
    label, items = TERMS[lang]
    block = f'<section class="faq-section" id="cfo-subscription">\n  <div class="sec-label">{label}</div>\n'
    for k, (q, a) in enumerate(items):
        block += f'\n  <details{" open" if k == 0 else ""}>\n    <summary>{q}</summary>\n    <div class="faq-answer">{a}</div>\n  </details>\n'
    block += '</section>\n\n'
    anchor = '<section class="faq-section" id="ip">'
    assert s.count(anchor) == 1, 'terms anchor'
    return s.replace(anchor, block + anchor)


def privacy(s, lang):
    a = s.index('<section class="faq-section" id="verdict-cfo">')
    b = s.index('</section>', a)
    sec = s[a:b]
    new_lis = ''.join(f'<li>{x}</li>' for x in PRIV_LI[lang])
    if PRIV_LI[lang][0] in sec:  # already applied: refresh
        sec = re.sub(r'<li><strong>Virtuse CFO [^<]*</strong>.*?</li>(?=<li>(?!<strong>(?:Odpovede|Pripojenie|Predplatné|AI answers|Bank connection|Virtuse CFO)))', '', sec, flags=re.S)
        for x in PRIV_LI[lang]:
            sec = sec.replace(f'<li>{x}</li>', '')
        mark = re.search(r'<li>[^<]*(?:nezadávajte|do not enter|Please do not)', sec)
    else:
        lis = [m for m in re.finditer(r'<li>.*?</li>', sec, re.S) if OLD_LI[lang] in m.group(0)]
        assert len(lis) == 1, f'{lang}: fee audit bullet {len(lis)}'
        sec = sec.replace(lis[0].group(0), '@@CFO@@')
        mark = None
    if '@@CFO@@' in sec:
        sec = sec.replace('@@CFO@@', new_lis)
    else:
        assert mark, 'privacy list anchor'
        sec = sec[:mark.start()] + new_lis + sec[mark.start():]
    row = lambda cells: '<tr>' + ''.join(f'<td style="{TD}">{c}</td>' for c in cells) + '</tr>'
    new_rows = ''.join(row(r) for r in PRIV_ROWS[lang])
    for r in PRIV_ROWS[lang]:
        sec = sec.replace(row(r), '')
    rows = [m.group(0) for m in re.finditer(r'<tr>.*?</tr>', sec, re.S)]
    old = [r for r in rows if any(re.search(r'<td[^>]*>' + re.escape(n), r) for n in OLD_ROWS[lang])]
    if old:
        assert len(old) == 2, f'{lang}: old rows {len(old)}'
        sec = sec.replace(old[0], new_rows).replace(old[1], '')
    else:
        pay = next(r for r in rows if re.search(r'<td[^>]*>(Platby a účtovníctvo|Payments and accounting)', r))
        sec = sec.replace(pay, new_rows + pay)
    if TRANSFER[lang] not in sec:
        m = re.search(r'(<li><strong>Resend</strong>.*?</li>)', sec, re.S)
        assert m, 'transfer list'
        sec = sec.replace(m.group(1), m.group(1) + TRANSFER[lang])
    return s[:a] + sec + s[b:]


def withdrawal(s, lang):
    old, new, extra = WD[lang]
    if new in s:
        return s
    assert s.count(old) == 1, 'withdrawal lead'
    i = s.index(old)
    j = s.index('</p>', i)
    return s[:i] + new + s[i + len(old):j] + extra + s[j:]


def apply(rel, fn, lang):
    for p in (ROOT / rel, ROOT / 'i18n-tools/legacy/src' / ('en' if lang == 'en' else lang) / Path(rel).name):
        if not p.exists():
            continue
        s = p.read_text(encoding='utf-8')
        out = fn(s, lang)
        if out != s:
            p.write_text(out, encoding='utf-8')
        print(('changed ' if out != s else 'same    ') + str(p.relative_to(ROOT)))


if __name__ == '__main__':
    for lang, pre in (('en', ''), ('sk', 'sk/')):
        apply(pre + 'terms-and-conditions.html', terms, lang)
        apply(pre + 'privacy-policy.html', privacy, lang)
        apply(pre + 'withdrawal.html', withdrawal, lang)
