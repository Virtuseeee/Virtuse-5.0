# Hero visual of the Virtuse CFO landing (17 Dec 2026, variant A of the canvas "Virtuse CFO: hero
# Prehľadu v PWA"): the app's phone overview with Nick's demo numbers.
# The screen is Slovak on the Slovak page and English elsewhere (the app speaks SK and EN).
# Decorative: the whole block is aria-hidden.
# Numbers read from the app's phone overview (period 1Y) with Bitcoin at the last close of the
# with Bitcoin fixed at 78,000 EUR (DEMO_PRICE_EUR, typed into the app's price field on the Data
# page, CoinGecko blocked; 17 Dec 2026). The curve is the app's own 1Y line scaled to 322 x 132.
# The landing screenshots in img/sophie/app-*.webp were taken at the same price. Re-read both together.

ICONS = {
    'home': 'M3 11l9-7 9 7v9H3zM9 20v-6h6v6',
    'cash': 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
    'pension': 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z',
    'public': 'M4 19h16M6 16l4-5 3 3 5-7',
    'btc': 'M9 5v14M9 7h5a3 3 0 0 1 0 6H9h6a3 3 0 0 1 0 6H9M11 3v2M11 19v2',
}
TABS_ICONS = ['M3 3h7v7H3zM14 3h7v4h-7zM14 10h7v11h-7zM3 13h7v8H3z', 'M4 5h16v11H8l-4 4z', 'M3 7h18v13H3zM8 7V4h8v3',
              'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M4 7h16M4 12h16M4 17h16']
COLORS = {'home': '#5faede', 'cash': '#2dd4bf', 'pension': '#a78bfa', 'public': '#f2c94c', 'btc': '#f7931a'}

SCREEN = {
    'en': dict(chip='DEMO: NICK', k='NET WORTH', v='€731,590', s='+€20,064 (+2.8%)', w='in a year', a0='31 Dec 2025', a1='today',
               chips=['1D', '1W', '1M', '6M', '1Y', 'All'], st=[('Assets', '€1,115,590'), ('Cash', '€93,405'), ('Liabilities', '−€384,000')],
               h='Assets', all='All 7 →',
               rows=[('home', 'Real estate', '1 item', '€840,000', '75.3%'), ('cash', 'Cash', '3 items', '€93,405', '8.4%'),
                     ('btc', 'Bitcoin', '1 item', '€71,334', '6.4%'), ('pension', 'Pension savings', '1 item', '€58,000', '5.2%'),
                     ('public', 'Public holdings', '1 item', '€52,850', '4.7%')],
               tabs=['Overview', 'Ask', 'Portfolio', 'Goals', 'Menu']),
    'sk': dict(chip='UKÁŽKA: NICK', k='ČISTÝ MAJETOK', v='731 590 €', s='+20 064 € (+2,8 %)', w='za rok', a0='31 decembra 2025', a1='dnes',
               chips=['1D', '1T', '1M', '6M', '1R', 'Všetko'], st=[('Majetok', '1 115 590 €'), ('Hotovosť', '93 405 €'), ('Záväzky', '−384 000 €')],
               h='Majetok', all='Všetkých 7 →',
               rows=[('home', 'Nehnuteľnosti', '1 položka', '840 000 €', '75,3 %'), ('cash', 'Hotovosť', '3 položky', '93 405 €', '8,4 %'),
                     ('btc', 'Bitcoin', '1 položka', '71 334 €', '6,4 %'), ('pension', 'Dôchodkové sporenie', '1 položka', '58 000 €', '5,2 %'),
                     ('public', 'Verejne obchodované', '1 položka', '52 850 €', '4,7 %')],
               tabs=['Prehľad', 'Opýtať sa', 'Portfólio', 'Ciele', 'Menu']),
}

LINE = 'M2 83 L28 96 L55 113 L82 102 L108 82 L134 81 L161 108 L188 96 L214 53 L240 44 L267 51 L294 87 L320 19'


def svg(d, size, color='currentColor'):
    return '<svg viewBox="0 0 24 24" width="%d" height="%d" fill="none" stroke="%s" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="%s"/></svg>' % (size, size, color, d)


def phone_html(lang):
    s = SCREEN['sk' if lang == 'sk' else 'en']
    chips = ''.join('<span%s>%s</span>' % (' class="on"' if i == 4 else '', x) for i, x in enumerate(s['chips']))
    stats = ''.join('<div><span>%s</span><b>%s</b></div>' % x for x in s['st'])
    bar = '<span style="width:75.3%;background:#5faede"></span><span style="width:8.4%;background:#2dd4bf"></span><span style="width:6.4%;background:#f7931a"></span><span style="width:5.2%;background:#a78bfa"></span><span style="width:4.7%;background:#f2c94c"></span>'
    rows = ''.join(
        '<div class="hp-row"><i style="color:%s;background:%s24">%s</i><span class="n"><b>%s</b><small>%s</small></span><span class="r"><b>%s</b><small>%s</small></span></div>'
        % (COLORS[k], COLORS[k], svg(ICONS[k], 16), name, sub, val, share) for k, name, sub, val, share in s['rows'])
    tabs = ''.join('<span%s>%s<em>%s</em></span>' % (' class="on"' if i == 0 else '', svg(TABS_ICONS[i], 19), t) for i, t in enumerate(s['tabs']))
    return f'''<div class="hero-phone" aria-hidden="true">
      <div class="hp-glow"></div>
      <div class="hp-device"><div class="hp-screen">
        <div class="hp-notch"></div>
        <div class="hp-top"><span class="hp-brand"><svg width="24" height="16" viewBox="0 0 760 483"><path fill="#7ec8ef" d="M30 0h220l250 483H280Z"/><path fill="#3a78d6" d="M510 0h245L645 205H400Z"/></svg>Virtuse <em>CFO</em></span><span class="hp-tag">{s['chip']}</span></div>
        <p class="hp-k">{s['k']}</p><p class="hp-v">{s['v']}</p><p class="hp-s{' up' if s['s'].startswith('+') else ''}">{s['s']} <span>{s['w']}</span></p>
        <svg class="hp-chart" viewBox="0 0 322 132" preserveAspectRatio="none"><defs><linearGradient id="hpFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7931a" stop-opacity=".32"/><stop offset="1" stop-color="#f7931a" stop-opacity="0"/></linearGradient></defs><path d="{LINE} L320 132 L2 132 Z" fill="url(#hpFill)"/><path d="{LINE}" fill="none" stroke="#f7931a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="320" cy="19" r="3.5" fill="#f7931a"/></svg>
        <div class="hp-axis"><span>{s['a0']}</span><span>{s['a1']}</span></div>
        <div class="hp-chips">{chips}</div>
        <div class="hp-stats">{stats}</div>
        <div class="hp-head"><b>{s['h']}</b><span>{s['all']}</span></div>
        <div class="hp-bar">{bar}</div>
        {rows}
        <div class="hp-tabs">{tabs}</div>
      </div></div>
    </div>'''
