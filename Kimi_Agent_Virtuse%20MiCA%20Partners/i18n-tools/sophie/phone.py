# Hero visual of the Virtuse CFO landing (17 Dec 2026, variant A of the canvas "Virtuse CFO: hero
# Prehľadu v PWA"): the app's phone overview with Nick's demo numbers and two floating cards.
# The screen is Slovak on the Slovak page and English elsewhere (the app speaks SK and EN);
# the two cards are in the page's language. Decorative: the whole block is aria-hidden.

ICONS = {
    'home': 'M3 11l9-7 9 7v9H3zM9 20v-6h6v6',
    'cash': 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'pension': 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
    'btc': 'M9 5v14M9 7h5a3 3 0 0 1 0 6H9h6a3 3 0 0 1 0 6H9M11 3v2M11 19v2',
}
TABS_ICONS = ['M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z', 'M4 5h16v11H8l-4 4z', 'M3 7h18v13H3zM8 7V4h8v3',
              'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M4 7h16M4 12h16M4 17h16']
COLORS = {'home': '#5faede', 'cash': '#2dd4bf', 'pension': '#a78bfa', 'btc': '#f7931a'}

SCREEN = {
    'en': dict(chip='DEMO: NICK', k='NET WORTH', v='€699,106', s='−€12,926 (−1.8%)', w='in a year', a0='31 Dec 2025', a1='today',
               chips=['1D', '1W', '1M', '6M', '1Y', 'All'], st=[('Assets', '€1,083,106'), ('Cash', '€93,405'), ('Liabilities', '−€384,000')],
               h='Assets', all='All 7 →',
               rows=[('home', 'Real estate', '1 item', '€840,000', '77.6%'), ('cash', 'Cash', '3 items', '€93,405', '8.6%'),
                     ('pension', 'Pension savings', '1 item', '€58,000', '5.4%'), ('btc', 'Bitcoin', '1 item', '€38,851', '3.6%')],
               tabs=['Overview', 'Ask', 'Portfolio', 'Goals', 'Menu']),
    'sk': dict(chip='UKÁŽKA: NICK', k='ČISTÝ MAJETOK', v='699 106 €', s='−12 926 € (−1,8 %)', w='za rok', a0='31. decembra 2025', a1='dnes',
               chips=['1D', '1T', '1M', '6M', '1R', 'Všetko'], st=[('Majetok', '1 083 106 €'), ('Hotovosť', '93 405 €'), ('Záväzky', '−384 000 €')],
               h='Majetok', all='Všetkých 7 →',
               rows=[('home', 'Nehnuteľnosti', '1 položka', '840 000 €', '77,6 %'), ('cash', 'Hotovosť', '3 položky', '93 405 €', '8,6 %'),
                     ('pension', 'Dôchodkové sporenie', '1 položka', '58 000 €', '5,4 %'), ('btc', 'Bitcoin', '1 položka', '38 851 €', '3,6 %')],
               tabs=['Prehľad', 'Opýtať sa', 'Portfólio', 'Ciele', 'Menu']),
}

# (label, question, answer with <b>, radar label, radar text with <b>)
CARDS = {
    'en': ('Ask your CFO', 'How much have I paid in fees?', 'Bitcoin fees at Kraken: <b>€300.81</b> since January 2024.', 'Radar · Liabilities', 'Liabilities equal <b>35.5%</b> of your assets.'),
    'sk': ('Opýtajte sa CFO', 'Koľko som zaplatil na poplatkoch?', 'Poplatky za Bitcoin na Krakene: <b>300,81&nbsp;€</b> od januára 2024.', 'Radar · Záväzky', 'Záväzky zodpovedajú <b>35,5&nbsp;%</b> vášho majetku.'),
    'cs': ('Zeptejte se CFO', 'Kolik jsem zaplatil na poplatcích?', 'Poplatky za Bitcoin na Krakenu: <b>300,81&nbsp;€</b> od ledna 2024.', 'Radar · Závazky', 'Závazky odpovídají <b>35,5&nbsp;%</b> vašeho majetku.'),
    'de': ('Fragen Sie Ihren CFO', 'Wie viel habe ich an Gebühren bezahlt?', 'Bitcoin-Gebühren bei Kraken: <b>300,81&nbsp;€</b> seit Januar 2024.', 'Radar · Verbindlichkeiten', 'Verbindlichkeiten entsprechen <b>35,5&nbsp;%</b> Ihres Vermögens.'),
    'fr': ('Demandez à votre CFO', 'Combien ai-je payé en frais&nbsp;?', 'Frais Bitcoin chez Kraken&nbsp;: <b>300,81&nbsp;€</b> depuis janvier 2024.', 'Radar · Dettes', 'Vos dettes représentent <b>35,5&nbsp;%</b> de vos actifs.'),
    'es': ('Pregunte a su CFO', '¿Cuánto he pagado en comisiones?', 'Comisiones de Bitcoin en Kraken: <b>300,81&nbsp;€</b> desde enero de 2024.', 'Radar · Pasivos', 'Sus pasivos equivalen al <b>35,5&nbsp;%</b> de sus activos.'),
    'pl': ('Zapytaj swojego CFO', 'Ile zapłaciłem w opłatach?', 'Opłaty za Bitcoin w Krakenie: <b>300,81&nbsp;€</b> od stycznia 2024.', 'Radar · Zobowiązania', 'Zobowiązania stanowią <b>35,5%</b> majątku.'),
    'hu': ('Kérdezze meg a CFO-t', 'Mennyit fizettem díjakra?', 'Bitcoin-díjak a Krakenen: <b>300,81&nbsp;€</b> 2024 januárja óta.', 'Radar · Kötelezettségek', 'A kötelezettségek a vagyon <b>35,5%-át</b> teszik ki.'),
    'uk': ('Запитайте свого CFO', 'Скільки я заплатив комісій?', 'Комісії за Біткоїн на Kraken: <b>300,81&nbsp;€</b> з січня 2024 року.', 'Радар · Зобов’язання', 'Зобов’язання становлять <b>35,5%</b> ваших активів.'),
    'ru': ('Спросите своего CFO', 'Сколько я заплатил комиссий?', 'Комиссии за Биткоин на Kraken: <b>300,81&nbsp;€</b> с января 2024 года.', 'Радар · Обязательства', 'Обязательства составляют <b>35,5%</b> ваших активов.'),
}

LINE = 'M2 64 L28 74 L55 86 L82 77 L108 64 L135 64 L162 83 L188 74 L215 30 L242 18 L268 25 L295 62 L320 92'


def svg(d, size, color='currentColor'):
    return '<svg viewBox="0 0 24 24" width="%d" height="%d" fill="none" stroke="%s" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="%s"/></svg>' % (size, size, color, d)


def phone_html(lang):
    s = SCREEN['sk' if lang == 'sk' else 'en']
    c = CARDS[lang]
    chips = ''.join('<span%s>%s</span>' % (' class="on"' if i == 4 else '', x) for i, x in enumerate(s['chips']))
    stats = ''.join('<div><span>%s</span><b>%s</b></div>' % x for x in s['st'])
    bar = '<span style="width:77.6%;background:#5faede"></span><span style="width:8.6%;background:#2dd4bf"></span><span style="width:5.4%;background:#a78bfa"></span><span style="width:4.9%;background:#f2c94c"></span><span style="width:3.6%;background:#f7931a"></span>'
    rows = ''.join(
        '<div class="hp-row"><i style="color:%s;background:%s24">%s</i><span class="n"><b>%s</b><small>%s</small></span><span class="r"><b>%s</b><small>%s</small></span></div>'
        % (COLORS[k], COLORS[k], svg(ICONS[k], 16), name, sub, val, share) for k, name, sub, val, share in s['rows'])
    tabs = ''.join('<span%s>%s<em>%s</em></span>' % (' class="on"' if i == 0 else '', svg(TABS_ICONS[i], 19), t) for i, t in enumerate(s['tabs']))
    return f'''<div class="hero-phone" aria-hidden="true">
      <div class="hp-glow"></div>
      <div class="hp-device"><div class="hp-screen">
        <div class="hp-notch"></div>
        <div class="hp-top"><span class="hp-brand"><svg width="24" height="16" viewBox="0 0 760 483"><path fill="#7ec8ef" d="M30 0h220l250 483H280Z"/><path fill="#3a78d6" d="M510 0h245L645 205H400Z"/></svg>Virtuse <em>CFO</em></span><span class="hp-tag">{s['chip']}</span></div>
        <p class="hp-k">{s['k']}</p><p class="hp-v">{s['v']}</p><p class="hp-s">{s['s']} <span>{s['w']}</span></p>
        <svg class="hp-chart" viewBox="0 0 322 132" preserveAspectRatio="none"><defs><linearGradient id="hpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7931a" stop-opacity=".32"/><stop offset="1" stop-color="#f7931a" stop-opacity="0"/></linearGradient></defs><path d="{LINE} L320 132 L2 132 Z" fill="url(#hpFill)"/><path d="{LINE}" fill="none" stroke="#f7931a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="320" cy="92" r="3.5" fill="#f7931a"/></svg>
        <div class="hp-axis"><span>{s['a0']}</span><span>{s['a1']}</span></div>
        <div class="hp-chips">{chips}</div>
        <div class="hp-stats">{stats}</div>
        <div class="hp-head"><b>{s['h']}</b><span>{s['all']}</span></div>
        <div class="hp-bar">{bar}</div>
        {rows}
        <div class="hp-tabs">{tabs}</div>
      </div></div>
      <div class="hp-card hp-ask"><p class="hp-label">{c[0]}</p><p class="hp-q">{c[1]}</p><p class="hp-a">{c[2]}</p></div>
      <div class="hp-card hp-radar"><p class="hp-label">{c[3]}</p><p class="hp-a">{c[4]}</p></div>
    </div>'''
