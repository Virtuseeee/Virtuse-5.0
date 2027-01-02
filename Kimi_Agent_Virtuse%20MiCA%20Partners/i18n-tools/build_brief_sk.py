#!/usr/bin/env python3
"""Build sk/news.html (Slovak Virtuse Brief) from news.html. Handover F3, 2026-11-11.

Same components and script (news.js reads <html lang="sk">); this script swaps the
static text, the head meta, the featured issue (from news/issues-sk.json) and the
links (Slovak pages where they exist, root-absolute paths otherwise).
Every key must be found, so a changed English string stops the build instead of
leaving English on the Slovak page.

  python3 i18n-tools/build_brief_sk.py          # write sk/news.html
  python3 i18n-tools/build_brief_sk.py --check  # exit 1 if sk/news.html is stale

The hero and the "Latest issue" card of news.html come from i18n-tools/build_brief_static.py,
which also runs this script. Here each block gets the Slovak version of its own story.
"""
import html, json, pathlib, re, sys

SITE = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = SITE / "news.html", SITE / "sk/news.html"

# Exact text nodes (whitespace-normalised) -> Slovak. "ty" form like the rest of sk/.
TEXT = {
    "Skip to content": "Preskočiť na obsah",
    "Magazine": "Magazín",
    "Bitcoin Data": "Bitcoin dáta",
    "Subscribe": "Odoberať",
    "Light": "Svetlý",
    "Desk updating": "Redakcia aktualizuje",
    "Coming up": "Najbližšie",
    "Add Virtuse as a preferred source on Google": "Pridaj si Virtuse medzi preferované zdroje v Google",
    "Follow Virtuse": "Sledovať Virtuse",
    "By the numbers": "V číslach",
    "1 BTC in gold": "1 BTC v zlate",
    "Sources: Federal Reserve Bank of New York, ECB, Bank of England, Bank of Japan.": "Zdroje: Federal Reserve Bank of New York, ECB, Bank of England, Bank of Japan.",
    "Get the Brief": "Získaj Brief",
    "Monday. Bitcoin and the macro that moves it.": "Každý pondelok. Bitcoin a makro, ktoré ním hýbe.",
    "Email": "E-mail",
    "One email every Monday. Unsubscribe with one click in any issue.": "Jeden e-mail každý pondelok. Odhlásiš sa jedným klikom v každom vydaní.",
    "Privacy": "Súkromie",
    "All stories": "Všetky články",
    "Central banks": "Centrálne banky",
    "Partners": "Partneri",
    "Bitcoin on the company balance sheet? Start with a free consultation.": "Bitcoin vo firemnej treasury? Začnite bezplatnou konzultáciou.",
    "We walk you through custody, accounting and risk. Custody with BitGo, an institutional custodian licensed under MiCA via Germany's BaFin.":
        "Prejdeme s vami úschovu, účtovníctvo aj riziká. Úschovu zabezpečuje BitGo, inštitucionálny správca s licenciou MiCA cez nemecký BaFin.",
    "Book a free consultation": "Rezervovať bezplatnú konzultáciu",
    "Advertisement, not editorial. Partner link: if you sign up, Virtuse may receive a commission. Your price does not change. Partner terms apply.":
        "Reklama, nie redakčný obsah. Partnerský odkaz: ak sa zaregistruješ, Virtuse môže získať províziu. Tvoja cena sa nemení. Platia podmienky partnera.",
    "How we earn": "Ako zarábame",
    "All issues": "Všetky vydania",
    "Latest news": "Najnovšie správy",
    "Read in the Magazine": "Čítať v Magazíne",
    "Ad": "Reklama",
    "· Latest issue": "· Najnovšie vydanie",
    "Bitcoin live; macro at the last daily close. Not a recommendation.": "Bitcoin naživo, makro podľa posledného denného uzavretia. Nie je to investičné odporúčanie.",
    "Prices": "Ceny",
    "Last price and daily change": "Posledná cena a denná zmena",
    "Gold": "Zlato",
    "Brent oil": "Ropa Brent",
    "US 10Y yield": "Výnos 10-ročných dlhopisov USA",
    "Sources: mempool.space, Yahoo Finance.": "Zdroje: mempool.space, Yahoo Finance.",
    "Policy rate, last move, next decision": "Sadzba, posledná zmena, ďalšie rozhodnutie",
    "Bitcoin and macro": "Bitcoin a makro",
    "More charts:": "Ďalšie grafy:",
    "Bitcoin monthly returns": "Mesačné výnosy Bitcoinu",
    "Bitcoin 200-week moving average": "200-týždňový kĺzavý priemer Bitcoinu",
    "Bitcoin Rainbow Chart": "Dúhový graf Bitcoinu",
    "Bitcoin glossary": "Bitcoin slovník",
    "Bitcoin realized price": "Realizovaná cena Bitcoinu",
    "Bitcoin bear markets compared": "Medvedie trhy Bitcoinu v porovnaní",
    "Install the Brief": "Nainštalovať Brief",
    "Bitcoin returns 2026 so far": "Výnosy Bitcoinu v roku 2026 (v angličtine)",
    "Bitcoin returns 2025": "Výnosy Bitcoinu v roku 2025 (v angličtine)",
    "The numbers we watch every week": "Čísla, ktoré sledujeme každý týždeň",
    "US inflation": "Inflácia v USA",
    "Euro area inflation": "Inflácia v eurozóne",
    "Slovakia inflation": "Inflácia na Slovensku",
    "Sources: BLS, Eurostat, alternative.me.": "Zdroje: BLS, Eurostat, alternative.me.",
    "Releases and rate decisions": "Zverejnenia dát a rozhodnutia o sadzbách",
    "Bitcoin data": "Bitcoin dáta",
    "All": "Všetko",
    "Market": "Trh",
    "Network": "Sieť",
    "Supply": "Ponuka",
    "All Bitcoin data": "Všetky dáta o Bitcoine",
    "Bitcoin price": "Cena Bitcoinu",
    "30 days, daily": "30 dní, denne",
    "30 days, daily average": "30 dní, denný priemer",
    "30 days": "30 dní",
    "Bitcoin dominance": "Dominancia Bitcoinu",
    "Bitcoin’s share of the whole crypto market value.": "Podiel Bitcoinu na hodnote celého kryptotrhu.",
    "Today": "Dnes",
    "Next difficulty adjustment": "Najbližšia úprava obtiažnosti",
    "estimate": "odhad",
    "Transaction fee": "Transakčný poplatok",
    "Next block": "Najbližší blok",
    "Next halving": "Najbližší halving",
    "Bitcoin mined": "Vyťažené bitcoiny",
    "From block height": "Podľa výšky bloku",
    "Bitcoin protocol": "Protokol Bitcoinu",
    "Tools": "Nástroje",
    "Retirement Calculator": "Dôchodková kalkulačka",
    "Will your Bitcoin last?": "Vystačí ti Bitcoin?",
    "Example": "Príklad",
    "Stack": "Zásoba",
    "Spending": "Výdavky",
    "Enter your BTC stack, savings and spending in euros, year by year, with growth and inflation.":
        "Zadaj zásobu BTC, úspory a výdavky v eurách. Rátame rok po roku, s rastom aj infláciou.",
    "Bitcoin retirement calculator": "Dôchodková kalkulačka Bitcoinu",
    "Score your Bitcoin plan": "Ohodnoť svoj bitcoinový plán",
    "Sample result": "Príklad výsledku",
    "Grade B": "Známka B",
    "The basics are in place, with gaps left. What is your score?": "Základy sú na mieste, ostávajú medzery. Aké je tvoje skóre?",
    "72/100 is a sample. Grade B starts at 70.": "72/100 je ukážka. Známka B od 70.",
    "An instant score with a letter grade and your 3 biggest gaps. Lite is free.": "Okamžité skóre so známkou a tvoje 3 najväčšie medzery. Lite zadarmo.",
    "Asset Class Returns": "Výnosy tried aktív",
    "Bitcoin against every asset class": "Bitcoin oproti všetkým triedam aktív",
    "Calendar-year returns in USD, %": "Ročné výnosy v USD, v %",
    "Yahoo Finance, USD total return.": "Yahoo Finance, total return v USD.",
    "Ten years of Bitcoin and the other asset classes. Best and worst each year.":
        "10 rokov Bitcoinu a ostatných tried aktív. Najlepšie a najhoršie v každom roku.",
    "Asset class returns": "Výnosy tried aktív",
    "Check your country’s rules": "Pozri pravidlá svojej krajiny",
    "Pick a country": "Vyber krajinu",
    "As of Q3 2026. Not tax advice.": "Stav k Q3 2026. Nie je to daňové poradenstvo.",
    "Bitcoin tax rules for 13 EU countries, and how ready it is for your heirs.":
        "Daňové pravidlá pre Bitcoin v 13 krajinách EÚ a kontrola pripravenosti pre dedičov.",
    "Tax and Inheritance Agent": "Tax &amp; Inheritance Agent",
    "Virtuse Brief. Bitcoin and the macro that moves it. No tokens. No PR.": "Virtuse Brief. Bitcoin a makro, ktoré ním hýbe. Žiadne tokeny. Žiadne PR.",
    "Archive": "Archív",
    "Privacy policy": "Ochrana osobných údajov",
    "Terms": "Podmienky",
    "Unsubscribe": "Odhlásiť sa",
    "Every Brief email ends with a one-click unsubscribe link. No issue at hand? Write to info@virtuse.com and we remove you within a few days.":
        "Každý e-mail Briefu končí odkazom na odhlásenie jedným klikom. Nemáš po ruke žiadne vydanie? Napíš na info@virtuse.com a do pár dní ťa odstránime.",
    "© 2018–2026 Virtuse Wealth Management, a.s. All rights reserved.": "© 2018–2026 Virtuse Wealth Management, a.s. Všetky práva vyhradené.",
    "Operator": "Prevádzkovateľ",
    ": Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovakia · Company ID (IČO) 36 709 042 · VAT ID SK2022293042 · Commercial Register of the Municipal Court Bratislava III, section Sa, file No. 4452/B · info@virtuse.com":
        ": Virtuse Wealth Management, a.s., Borinka 65, 900 32 Borinka, Slovensko · IČO 36 709 042 · IČ DPH SK2022293042 · Obchodný register Mestského súdu Bratislava III, oddiel Sa, vložka č. 4452/B · info@virtuse.com",
}
ATTR = {
    "Live Bitcoin stats": "Bitcoin naživo",
    "Stack": "Zásoba",
    "Spending": "Výdavky",
    "Country": "Krajina",
    "Language": "Jazyk",
    "Switch to light theme": "Prepnúť na svetlý režim",
    "Email address": "E-mailová adresa",
    "Top stories": "Hlavné správy",
    "Filter": "Filtrovať",
    "Partners (advertisement)": "Partneri (reklama)",
    "BitGo and Virtuse: Bitcoin custody partner": "BitGo a Virtuse: partner pre úschovu Bitcoinu",
    "Type your email…": "Napíš svoj e-mail…",
}
HEAD = [
    ('<html lang="en"', '<html lang="sk"'),
    ('data-consultation-lang="en"', 'data-consultation-lang="sk"'),
    ("<title>Virtuse Brief: everything that moves Bitcoin. Free.</title>", "<title>Virtuse Brief: všetko, čo hýbe Bitcoinom. Zadarmo.</title>"),
    ('content="Bitcoin and the macro that moves it: daily news, the Brief newsletter, magazine, prices, central banks and live Bitcoin data. Free. No tokens. No PR."',
     'content="Bitcoin a makro, ktoré ním hýbe: denné správy, newsletter Brief, magazín, ceny, centrálne banky a živé dáta o Bitcoine. Zadarmo. Bez tokenov, bez PR."'),
    ('<link rel="canonical" href="https://virtuse.com/news.html">', '<link rel="canonical" href="https://virtuse.com/sk/news.html">'),
    ('<meta property="og:url" content="https://virtuse.com/news.html">', '<meta property="og:url" content="https://virtuse.com/sk/news.html">'),
    ('<meta property="og:locale" content="en_US">', '<meta property="og:locale" content="sk_SK">\n<meta property="og:locale:alternate" content="en_US">'),
    ('<meta property="og:title" content="Virtuse Brief: everything that moves Bitcoin. Free.">', '<meta property="og:title" content="Virtuse Brief: všetko, čo hýbe Bitcoinom. Zadarmo.">'),
    ('<meta name="twitter:title" content="Virtuse Brief: everything that moves Bitcoin. Free.">', '<meta name="twitter:title" content="Virtuse Brief: všetko, čo hýbe Bitcoinom. Zadarmo.">'),
]
# Pages with a Slovak version: link those; everything else root-absolute.
SK_PAGES = {"news.html", "cfo.html", "how-we-earn.html", "lending.html", "operator.html", "privacy-policy.html",
            "terms-and-conditions.html", "bitcoin-data.html", "retirement-calculator.html", "verdict.html",
            "asset-returns.html", "tax-agent.html", "fear-greed.html", "btc-dominance.html",
            "btc-monthly-returns.html", "ma-200w.html", "rainbow-chart.html",
            "realized-price.html", "bear-markets.html"}

def norm(t): return " ".join(t.split())

def sk_jsonld():
    """The Slovak editions as structured data, from the same script as the English block."""
    sys.path.insert(0, str(SITE.parent / "seo-ops"))
    import news_jsonld
    return news_jsonld.build("sk")

def main():
    s = SRC.read_text()
    for a, b in HEAD:
        assert s.count(a) == 1, f"head: {a[:60]}"
        s = s.replace(a, b)
    # The English JSON-LD is dropped here; the Slovak editions get their own block below (2027-01-02).
    s = re.sub(r"<!-- news-jsonld:start.*?<!-- news-jsonld:end -->\n?", "", s, flags=re.S)
    head, body = s.split("<body", 1)
    used = set()
    def text_sub(m):
        raw = m.group(1); key = norm(raw)
        if key in TEXT:
            used.add(key)
            lead = raw[: len(raw) - len(raw.lstrip())]; tail = raw[len(raw.rstrip()):]
            return ">" + lead + TEXT[key] + tail + "<"
        return m.group(0)
    body = re.sub(r">([^<>]+)<", text_sub, body)
    def attr_sub(m):
        k = html.unescape(m.group(2))
        if k in ATTR:
            used.add("@" + k)
            return f'{m.group(1)}="{html.escape(ATTR[k], quote=True)}"'
        return m.group(0)
    body = re.sub(r'(aria-label|placeholder|alt|title)="([^"]+)"', attr_sub, body)
    missing = [k for k in TEXT if k not in used] + ["@" + k for k in ATTR if "@" + k not in used]
    assert not missing, f"not found in news.html (changed English?): {missing}"
    s = head + "<body" + body

    # Newsletter: the static first card is the newest Slovak issue.
    sk = json.loads((SITE / "news/issues-sk.json").read_text())["issues"]
    feat = next(i for i in sk if not i.get("lang") and not i.get("essay"))
    en_slug = feat["en_slug"]
    MONTHS = "januára februára marca apríla mája júna júla augusta septembra októbra novembra decembra".split()
    ORD = " prvého druhého tretieho štvrtého piateho šiesteho siedmeho ôsmeho deviateho desiateho jedenásteho dvanásteho trinásteho štrnásteho pätnásteho šestnásteho sedemnásteho osemnásteho devätnásteho".split(" ")
    def sk_date(ymd):  # dates in words, no dotted ordinals (house rule)
        y, m, d = (int(x) for x in ymd.split("-"))
        day = ORD[d] if d < 20 else " ".join(x for x in ("dvadsiateho" if d < 30 else "tridsiateho", ORD[d % 10]) if x)
        return f"{day} {MONTHS[m - 1]} {y}"
    s = s.replace(f"/stories/{en_slug}/", f"/sk/stories/{feat['slug']}/")
    s = s.replace(f'data-issue-slug="{en_slug}"', f'data-issue-slug="{feat["slug"]}"')
    s, n = re.subn(r'(<h3 class="pt-card-title"><a [^>]*>)[^<]*(</a>)', lambda m: m.group(1) + html.escape(feat["title"]) + m.group(2), s, count=1)
    assert n == 1, "newsletter card title"
    s, n = re.subn(r'(<p class="pt-card-dek">)[^<]*(</p>)', lambda m: m.group(1) + html.escape(feat["excerpt"]) + m.group(2), s, count=1)
    assert n == 1, "newsletter card deck"
    s, n = re.subn(r'(<p class="pt-card-date"><time datetime="(\d{4}-\d\d-\d\d)">)[^<]*(</time>)', lambda m: m.group(1) + sk_date(m.group(2)) + m.group(3), s, count=1)
    assert n == 1, "newsletter card date"
    # Dateline: empty and hidden in the static page, news.js writes today's date (Bratislava).
    # A dated <time> copied in by hand (Brief desk) is emptied again, so no build brings a fixed date back.
    s, n = re.subn(r'<time id="todayDate"[^>]*>[^<]*</time>', '<time id="todayDate" hidden></time>', s)
    assert n == 1, "dateline"
    # Hero lead (static fallback before news.js paints it): the Slovak version of the same
    # Magazine story, read from its pre-rendered page. A weekly issue in the hero is handled above.
    m = re.search(r'<article class="pt-lead" id="heroLead">.*?</article>', s, re.S)
    assert m, "hero lead"
    lead = m.group(0)
    lead_en = re.search(r'href="/stories/([^"/]+)/"', lead)
    if lead_en:
        en_page = (SITE / "stories" / lead_en.group(1) / "index.html").read_text()
        lead_sk = re.search(r'hreflang="sk" href="https://virtuse\.com/sk/stories/([^/"]+)/"', en_page)
        assert lead_sk, f"hero story {lead_en.group(1)} has no Slovak version"
        sk_page = (SITE / "sk/stories" / lead_sk.group(1) / "index.html").read_text()
        def og(name): return re.search(r'<meta property="og:%s" content="([^"]*)"' % name, sk_page).group(1)
        title, dek, slug = og("title"), og("description"), lead_sk.group(1)
        lead = lead.replace(f"/stories/{lead_en.group(1)}/", f"/sk/stories/{slug}/").replace(f'data-issue-slug="{lead_en.group(1)}"', f'data-issue-slug="{slug}"')
    else:
        title, dek = html.escape(feat["title"]), html.escape(feat["excerpt"])
    lead, n = re.subn(r'(<h2 class="pt-lead-title"><a [^>]*>)[^<]*(</a>)', lambda x: x.group(1) + title + x.group(2), lead)
    if n:  # an empty hero (JS-only) is left alone
        lead, k = re.subn(r'(<p class="pt-dek">)[^<]*(</p>)', lambda x: x.group(1) + dek + x.group(2), lead)
        assert k == 1, "hero lead deck"
        lead = re.sub(r'(<time datetime="(\d{4}-\d\d-\d\d)">)[^<]*(</time>)', lambda x: x.group(1) + sk_date(x.group(2)) + x.group(3), lead)
        s = s[:m.start()] + lead + s[m.end():]
    # Share texts: the Slovak version of the issue whose picture is in og:image, so text and picture match.
    shared = re.search(r'<meta property="og:image" content="[^"]*/brief-(\d{4})(\d\d)(\d\d)\.', s)
    if shared:
        feat = next((i for i in sk if i["date"] == "-".join(shared.groups()) and not i.get("lang") and not i.get("essay")), feat)
    s = s.replace('<meta property="og:description" content="', '<meta property="og:description" content="' + html.escape(feat["excerpt"]) + '" data-en="', 1)
    s = re.sub(r' data-en="[^"]*"', "", s, count=1)
    s = re.sub(r'(<meta name="twitter:description" content=")[^"]*"', lambda m: m.group(1) + html.escape(feat["excerpt"]) + '"', s)
    s = re.sub(r'(<meta (?:property="og:image:alt"|name="twitter:image:alt") content=")[^"]*"', lambda m: m.group(1) + html.escape(feat["title"]) + ' · Virtuse Brief"', s)

    # Language switch: SK is current.
    a = '<a href="/news.html" hreflang="en" lang="en" aria-current="true">EN</a><a href="/sk/news.html" hreflang="sk" lang="sk">SK</a>'
    assert s.count(a) == 1, "language switch not found"
    s = s.replace(a, '<a href="/news.html" hreflang="en" lang="en">EN</a><a href="/sk/news.html" hreflang="sk" lang="sk" aria-current="true">SK</a>')
    # Links: relative -> root-absolute, Slovak page where one exists.
    def link_sub(m):
        attr, url = m.group(1), m.group(2)
        if url.startswith(("http", "mailto:", "#", "data:", "/sk/")) or url in ("/news.html",):
            return m.group(0)
        path = url.lstrip("/")
        page = path.split("?")[0].split("#")[0]
        if page == "sophie-cfo.html":  # Virtuse CFO landing page, Slovak version
            return f'{attr}="/sk/cfo.html{path[len(page):]}"'
        if page in SK_PAGES:
            return f'{attr}="/sk/{path}"'
        if page == "bitcoin-glossary/":  # Slovak glossary (seo-build/glossary.mjs)
            return f'{attr}="/sk/bitcoin-slovnik/{path[len("bitcoin-glossary/"):]}"'
        if page == "stories/":
            return f'{attr}="/sk/stories/{path[len("stories/"):]}"'
        if path == "":
            return f'{attr}="/sk/index.html"'
        return f'{attr}="/{path}"'
    s = re.sub(r'(href|src)="([^"]*)"', link_sub, s)
    s = s.replace('<link rel="alternate" hreflang="en" href="/news.html">', '<link rel="alternate" hreflang="en" href="https://virtuse.com/news.html">')
    s = s.replace("/sk/tax-agent.html?utm_source=brief&amp;utm_medium=europe", "/sk/tax-agent.html?utm_source=brief&amp;utm_medium=europe")
    s = s.replace('<link rel="manifest" href="/news/pwa/manifest-en.json">', '<link rel="manifest" href="/news/pwa/manifest-sk.json">')  # PWA: Slovak Brief app
    assert s.count("</head>") == 1
    s = s.replace("</head>", sk_jsonld() + "\n</head>")
    if "--check" in sys.argv:
        sys.exit(0 if OUT.exists() and OUT.read_text() == s else 1)
    OUT.write_text(s)
    print(f"sk/news.html written ({len(TEXT)} texts, {len(ATTR)} attributes)")

main()
