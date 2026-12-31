/* German texts for the chart pages. Figures come from facts.mjs; no advice, no forecasts. */
import * as F from './facts.mjs';
const NB = '\u00a0';
const num = (x, d = 0) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x, d = 1) => num(x * 100, d) + NB + '%';
const sg = (v, d) => { d = d ?? (Math.abs(v) >= 1 ? 0 : 1); return (v < 0 ? '−' : '+') + num(Math.abs(v) * 100, d) + NB + '%'; };
const usd = n => num(n) + NB + 'US-Dollar';
const day = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const x = (m, d = 2) => num(m, d) + '×';
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1]);
const BANDS = ['Praktisch ein Ausverkauf', 'KAUFEN!', 'Akkumulieren', 'Noch günstig', 'HODL!', 'Ist das eine Blase?', 'FOMO nimmt zu', 'Verkaufen. Im Ernst, VERKAUFEN!', 'Maximale Blasenzone'];

export const faqTitle = 'Fragen <span>und Antworten</span>';

export const pages = {
  'ma-200w'() {
    const f = F.wma();
    return {
      title: 'Bitcoin 200 WMA: 200-Wochen-Durchschnitt heute | Virtuse',
      h1: 'Bitcoin 200 WMA: <span>gleitender 200-Wochen-Durchschnitt</span>',
      sections: [{
        id: 'was-ist-200-wma', h: 'Was ist <span>die 200 WMA von Bitcoin?</span>', p: [
          `200 WMA steht für „200-week moving average“, auf Deutsch gleitender 200-Wochen-Durchschnitt. Addiert werden die letzten 200 Wochenschlusskurse von Bitcoin, die Summe wird durch 200 geteilt. Jede Woche kommt ein neuer Schlusskurs hinzu und der älteste fällt heraus. 200 Wochen sind rund 3,8 Jahre, also fast ein ganzer Halving-Zyklus. Kurze Ausschläge verschwinden dadurch fast vollständig.`,
          `Die Linie bewegt sich deshalb sehr langsam. Seit Beginn der Reihe im Mai 2014 ist der Durchschnitt in keiner einzigen Woche gefallen, auch nicht in den Bärenmärkten von 2018 und 2022. Das ist eine Eigenschaft der Berechnung und der bisherigen Kursgeschichte, keine Garantie: Bleibt der Kurs lange genug unter den Werten, die herausfallen, sinkt auch der Durchschnitt.`,
        ] }, {
        id: 'abstand-zum-durchschnitt', h: 'Wie weit lag der Kurs <span>vom Durchschnitt entfernt?</span>', p: [
          `Aussagekräftiger als die Linie allein ist das Vielfache, also Kurs geteilt durch 200-Wochen-Durchschnitt. Am ${day(f.peak.ts)} schloss Bitcoin beim ${num(f.peak.m, 1)}-Fachen des Durchschnitts, dem höchsten Wochenwert der Reihe. 2021 war es höchstens das ${num(f.peak21.m, 1)}-Fache, 2025 höchstens das ${num(f.peak25.m, 1)}-Fache. Die Ausschläge nach oben sind von Zyklus zu Zyklus kleiner geworden.`,
          `Nach unten war der tiefste Wochenschluss des Bärenmarkts 2022 das ${num(f.low22.m, 2)}-Fache am ${day(f.low22.ts)}. Insgesamt schloss Bitcoin bis zum ${day(f.last.ts)} in ${f.below} von ${f.n} Wochen unter dem Durchschnitt, das sind ${pct(f.below / f.n)}. Die Tabelle weiter oben listet jede dieser Phasen auf.`,
        ],
        table: { cap: 'Bitcoin und 200-Wochen-Durchschnitt am letzten Sonntag des Jahres, unten der letzte Wochenschluss', cols: ['Woche', 'Bitcoin', '200 WMA', 'Vielfaches'],
          rows: [...f.ends, ...(f.ends.some(e => e.ts === f.last.ts) ? [] : [f.last])].map(e => [day(e.ts), usd(e.price), usd(e.wma), x(e.m)]) },
      }, {
        id: '200-wochen-200-tage', h: '200 Wochen <span>oder 200 Tage?</span>', p: [
          `Die beiden Linien werden oft verwechselt. Der 200-Tage-Durchschnitt umfasst gut sechseinhalb Monate und reagiert schnell auf Kursbewegungen, deshalb kreuzt der Kurs ihn häufig. Der 200-Wochen-Durchschnitt umfasst die siebenfache Zeitspanne und beschreibt die langfristige Lage. Diese Seite zeigt nur den 200-Wochen-Durchschnitt.`,
          `Zum Einordnen helfen zwei weitere Charts: der <a href="/de/rainbow-chart.html">Bitcoin-Regenbogen-Chart</a> mit einer langfristigen Trendkurve und die <a href="/de/btc-monthly-returns.html">monatlichen Bitcoin-Renditen</a> seit 2010.`,
        ] }],
      faq: [
        ['Was bedeutet 200 WMA bei Bitcoin?', `200 WMA ist die Abkürzung für „200-week moving average“, den gleitenden Durchschnitt der letzten 200 Wochenschlusskurse. Er umfasst rund 3,8 Jahre.`],
        ['Wie hoch ist der 200-Wochen-Durchschnitt von Bitcoin aktuell?', `Den aktuellen Wert sehen Sie oben auf dieser Seite, zusammen mit dem Bitcoin-Kurs und dem Datum der Berechnung. Beim Wochenschluss am ${day(f.last.ts)} lag er bei ${usd(f.last.wma)}.`],
        ['Ist Bitcoin schon einmal unter die 200 WMA gefallen?', `Ja. Bis zum ${day(f.last.ts)} schloss Bitcoin in ${f.below} von ${f.n} Wochen darunter. Die längste zusammenhängende Phase dauerte 30 Wochen, von August 2022 bis März 2023.`],
        ['Ist die 200 WMA eine Kursuntergrenze?', `Nein. Die Tiefpunkte von 2015, 2018 und 2022 lagen in der Nähe des Durchschnitts, 2022 und 2026 schloss der Kurs aber deutlich darunter. Der Durchschnitt beschreibt vergangene Kurse und sagt künftige nicht voraus. Das ist keine Anlageberatung.`],
        ['Woher stammen die Daten?', `Aus den Tagespreisen von CoinMetrics seit Juli 2010. Als Wochenschluss gilt der Sonntag (UTC). Die Daten werden täglich aktualisiert.`],
      ],
    };
  },

  'fear-greed'() {
    const f = F.fng(), D = f.days, lowDay = f.low.days[f.low.days.length - 1];
    return {
      sections: [{
        id: 'berechnung', h: 'Wie der Angst-und-Gier-Index <span>berechnet wird</span>', p: [
          `Der Index stammt von Alternative.me und gilt nur für Bitcoin. Nach Angaben des Anbieters fließen sechs Quellen mit festen Gewichten ein. Die Umfragen sind derzeit ausgesetzt.`,
        ],
        table: { cap: 'Bestandteile des Index laut Alternative.me', cols: ['Quelle', 'Gewicht', 'Was gemessen wird'], rows: [
          ['Volatilität', '25' + NB + '%', 'Schwankung und größter Rückgang im Vergleich zu den letzten 30 und 90 Tagen'],
          ['Momentum und Volumen', '25' + NB + '%', 'Handelsvolumen und Kursdynamik im Vergleich zu 30 und 90 Tagen'],
          ['Soziale Medien', '15' + NB + '%', 'Zahl und Tempo der Reaktionen auf Beiträge zu Bitcoin'],
          ['Umfragen', '15' + NB + '%', 'wöchentliche Umfragen, derzeit ausgesetzt'],
          ['Bitcoin-Dominanz', '10' + NB + '%', 'steigender Marktanteil zählt als Angst, fallender als Gier'],
          ['Google Trends', '10' + NB + '%', 'Veränderung der Suchanfragen rund um Bitcoin'],
        ] },
        after: [`Rund die Hälfte des Index hängt also direkt am Kurs und am Handel. Er reagiert auf Bewegungen, die schon stattgefunden haben. Den Marktanteil, der ebenfalls einfließt, zeigt unser Chart zur <a href="/de/btc-dominance.html">Bitcoin-Dominanz</a>.`],
      }, {
        id: 'historie', h: 'Der Index <span>seit 2018</span>', p: [
          `Wir haben alle Tageswerte vom ${day(f.from)} bis zum ${day(f.asOf)} ausgewertet, zusammen ${num(D)} Tage. Am häufigsten zeigte der Index Angst (${pct(f.zones[1] / D)}), Gier (${pct(f.zones[3] / D)}) und extreme Angst (${pct(f.zones[0] / D)}). Extreme Gier war mit ${pct(f.zones[4] / D)} am seltensten, ${pct(f.zones[2] / D)} der Tage waren neutral.`,
          `Der tiefste Wert der Reihe ist ${f.low.value}. Er wurde im August 2019, im Februar 2026 und zuletzt am ${day(lowDay)} erreicht. Der höchste Wert ist ${f.high.value}, gemessen im Juni 2019 und an mehreren Tagen zwischen Dezember 2020 und Februar 2021.`,
        ],
        table: { cap: 'Angst-und-Gier-Index nach Jahren, Tageswerte von Alternative.me (2018 ab 1. Februar)', cols: ['Jahr', 'Durchschnitt', 'Tiefster Wert', 'Höchster Wert'], rows: f.years.map(y => [y.y, y.avg, y.low, y.high]) },
        after: [`Extreme Werte können lange anhalten. Ein niedriger Stand sagt nicht, dass der Kurs seinen Tiefpunkt erreicht hat, und ein hoher nicht, dass er fallen wird. Wie sich der Kurs in einzelnen Monaten entwickelt hat, zeigen die <a href="/de/btc-monthly-returns.html">monatlichen Bitcoin-Renditen</a>.`],
      }],
    };
  },

  'rainbow-chart'() {
    const f = F.rainbow(), T = Object.fromEntries(f.tops.map(t => [t.y, t.w]));
    return {
      h1: 'Bitcoin-Regenbogen-<span>Chart</span>',
      sections: [{
        id: 'berechnung', h: 'Wie der Regenbogen <span>berechnet wird</span>', p: [
          `Grundlage ist eine logarithmische Regression: eine Trendkurve, die nur vom Alter des Netzwerks abhängt, gezählt in Tagen seit dem 9. Januar 2009. Sie steigt anfangs steil und wird mit den Jahren flacher. Ein Forennutzer mit dem Namen Trolololo veröffentlichte sie 2014, später kamen die Farben hinzu.`,
          `Um diese Kurve liegen neun gleich breite Bänder. Weil die Preisachse logarithmisch ist, entspricht jedes Band demselben prozentualen Abstand: Von einer Bandgrenze zur nächsten steigt der Preis um rund 43${NB}%. Blaue und grüne Bänder liegen unter der Trendkurve, rote darüber. Die Namen der Bänder sind ein Scherz aus der Bitcoin-Szene und keine Handlungsempfehlung.`,
        ] }, {
        id: 'historie', h: 'In welchem Band <span>lag Bitcoin bisher?</span>', p: [
          `Von ${f.n} Wochenschlusskursen zwischen Januar 2011 und dem ${day(f.last.ts)} entfielen die meisten auf das dritte und zweite Band von unten. Die beiden obersten Bänder erreichte der Kurs in ${pct((f.count[7] + f.count[8]) / f.n)} der Wochen.`,
        ],
        table: { cap: 'Wochenschlusskurse je Band seit Januar 2011, von oben nach unten', cols: ['Band', 'Wochen', 'Anteil'], rows: BANDS.map((b, i) => [b, f.count[i], pct(f.count[i] / f.n)]).reverse() },
        after: [
          `Jeder Zyklus kam weniger hoch hinaus. 2011 und 2013 schoss der Kurs über den Regenbogen hinaus, im Dezember 2017 reichte es bis in das oberste Band. 2021 war bei „${BANDS[T[2021].k]}“ Schluss, dem siebten Band von unten, und 2025 bei „${BANDS[T[2025].k]}“, dem vierten.`,
          `Zuletzt lag Bitcoin sogar unter der untersten Grenze. Am ${day(f.last.ts)} schloss die Woche bei ${usd(f.last.price)}, die Unterkante des Regenbogens lag bei rund ${usd(Math.round(f.edge / 100) * 100)}. Solche Wochen gab es seit 2011 nur ${f.under}, die erste am ${day(f.underFrom)}. Der Chart zählt sie zum untersten Band.`,
        ] }, {
        id: 'grenzen', h: 'Was der Chart <span>nicht kann</span>', p: [
          `Die Kurve wurde an Kursen bis 2014 angepasst und unterstellt, dass sich das Wachstum nach demselben Muster fortsetzt. Dafür gibt es keinen Grund außer der Vergangenheit. Der Regenbogen kennt weder Zinsen noch Regulierung oder Nachfrage, und dass der Kurs aus den Bändern fallen kann, zeigt das Jahr 2026.`,
          `Als Vergleich eignet sich der <a href="/de/ma-200w.html">200-Wochen-Durchschnitt</a>: Er wird aus tatsächlichen Schlusskursen berechnet und enthält keine Annahme über die Zukunft.`,
        ] }],
      faq: [
        ['Was ist der Bitcoin-Regenbogen-Chart?', `Ein langfristiger Chart des Bitcoin-Preises auf logarithmischer Skala. Neun Farbbänder zeigen, wie weit der Preis über oder unter einer Trendkurve liegt.`],
        ['In welchem Band liegt Bitcoin heute?', `Das aktuelle Band steht oben auf dieser Seite unter dem Bitcoin-Preis und wird live berechnet. Beim Wochenschluss am ${day(f.last.ts)} lag der Kurs unter der untersten Grenze des Regenbogens.`],
        ['Was bedeuten die Farben?', `Blau und Grün stehen für Preise unter der Trendkurve, Gelb für die Mitte, Orange und Rot für Preise deutlich darüber.`],
        ['Ist der Regenbogen-Chart zuverlässig?', `Er beschreibt die Vergangenheit und ist kein Prognosemodell. Die Kurve stammt von 2014, und 2026 schloss Bitcoin mehrere Wochen unter dem untersten Band. Das ist keine Anlageberatung.`],
      ],
    };
  },

  'btc-monthly-returns'() {
    const f = F.monthly(), M = n => f.months[n - 1], s = `${MON[f.lastM - 1]} ${f.lastY}`, o = M(10), nv = M(11);
    return {
      sections: [{
        id: 'beste-monate', h: 'Beste und schlechteste <span>Monate für Bitcoin</span>', p: [
          `Nach dem Median war der ${MON[f.best.m - 1]} bisher der stärkste Monat (${sg(f.best.med)}) und der ${MON[f.worst.m - 1]} der schwächste (${sg(f.worst.med)}). Im Durchschnitt führt der ${MON[f.bestAvg.m - 1]} mit ${sg(f.bestAvg.avg)}, vor allem wegen des Jahres ${f.bestAvg.best.y} (${sg(f.bestAvg.best.v)}). Am häufigsten im Plus lagen ${list(f.most.map(m => MON[m.m - 1]))} mit jeweils ${f.most[0].pos} von ${f.most[0].n} Jahren.`,
          `Von ${f.n} vollständigen Monaten seit August 2010 endeten ${f.pos} höher als der Vormonat, das sind ${pct(f.pos / f.n, 0)}. Stand der Auswertung: ${s}.`,
        ],
        table: { cap: `Bitcoin-Rendite nach Kalendermonat in US-Dollar, vollständige Monate bis ${s}`, cols: ['Monat', 'Median', 'Durchschnitt', 'Im Plus', 'Bestes Jahr', 'Schlechtestes Jahr'],
          rows: f.months.map(m => [MON[m.m - 1], sg(m.med), sg(m.avg), `${m.pos} von ${m.n}`, `${m.best.y} (${sg(m.best.v)})`, `${m.worst.y} (${sg(m.worst.v)})`]) },
      }, {
        id: 'jahresrenditen', h: 'Bitcoin-Rendite <span>nach Jahren</span>', p: [
          `Die Jahresrendite läuft vom letzten Schlusskurs des Vorjahres bis zum letzten Schlusskurs des Jahres. Von ${f.years.length} vollständigen Jahren endeten ${f.years.filter(y => y.v > 0).length} im Plus. Das laufende Jahr steht oben in der Heatmap.`,
        ],
        table: { cap: 'Bitcoin-Rendite je Kalenderjahr in US-Dollar', cols: ['Jahr', 'Rendite'], rows: f.years.slice().reverse().map(y => [y.y, sg(y.v)]) },
      }, {
        id: 'median-durchschnitt', h: 'Median <span>oder Durchschnitt?</span>', p: [
          `Der Durchschnitt teilt die Summe aller Renditen durch die Zahl der Jahre. Ein einziges Ausnahmejahr kann ihn stark verschieben. Der Median ist der mittlere Wert der sortierten Jahre, ein Ausreißer ändert ihn kaum. Der November zeigt den Unterschied: Der Durchschnitt liegt bei ${sg(nv.avg)}, der Median bei ${sg(nv.med)}, weil der November ${nv.best.y} allein ${sg(nv.best.v)} brachte.`,
          `Sechzehn oder siebzehn Werte je Monat sind außerdem eine kleine Stichprobe. Ein Muster in der Tabelle ist eine Beschreibung der Vergangenheit und keine Regel für das nächste Jahr. Wie Bitcoin gegen Aktien, Anleihen und Gold abschnitt, zeigen die <a href="/de/asset-returns.html">Renditen der Anlageklassen</a>.`,
        ] }],
      faq: [
        ['Welcher Monat ist für Bitcoin der beste?', `Nach dem Median der ${MON[f.best.m - 1]} mit ${sg(f.best.med)}, im Plus in ${f.best.pos} von ${f.best.n} Jahren. Nach dem Durchschnitt der ${MON[f.bestAvg.m - 1]} mit ${sg(f.bestAvg.avg)}. Vollständige Monate bis ${s}.`],
        ['Welcher Monat ist für Bitcoin der schlechteste?', `Nach dem Median der ${MON[f.worst.m - 1]} mit ${sg(f.worst.med)}, im Plus in ${f.worst.pos} von ${f.worst.n} Jahren. Nach dem Durchschnitt der ${MON[f.worstAvg.m - 1]} mit ${sg(f.worstAvg.avg)}. Vollständige Monate bis ${s}.`],
        ['Was ist mit „Uptober“ gemeint?', `So heißt in der Bitcoin-Szene der Oktober. Er endete seit 2010 in ${o.pos} von ${o.n} Jahren im Plus, mit einem Median von ${sg(o.med)}. Der schlechteste Oktober war ${o.worst.y} mit ${sg(o.worst.v)}.`],
        ['Sind die Renditen in Euro anders als in US-Dollar?', `Ja. Die Euro-Rendite berücksichtigt zusätzlich die Veränderung des EUR/USD-Kurses im selben Zeitraum. Steigt der Euro, fällt sie niedriger aus als die Dollar-Rendite. In der Heatmap können Sie zwischen beiden Währungen wechseln.`],
        ['Woher stammen die Daten?', `Der Bitcoin-Referenzkurs kommt von CoinMetrics, der EUR/USD-Kurs von der Europäischen Zentralbank. Die Heatmap wird täglich aktualisiert. Vergangene Renditen sagen künftige nicht voraus. Das ist keine Anlageberatung.`],
      ],
    };
  },

  'asset-returns'() {
    const f = F.assets(), b = y => f.rank.find(r => r.y === y).btc;
    return {
      sections: [{
        id: 'bitcoin-im-vergleich', h: 'Bitcoin: <span>ganz oben oder ganz unten</span>', p: [
          `In den ${f.rank.length} vollen Jahren von ${f.from} bis ${f.to} lag Bitcoin ${f.first.length}-mal auf Platz 1 der ${f.n} Anlageklassen und ${f.last.length}-mal auf dem letzten Platz. Dazwischen war es nie. Verlustjahre waren ${list(f.last.map(y => `${y} (${sg(b(y))})`))}.`,
          `Das zeigt, warum eine einzelne Jahreszahl wenig aussagt. Eine hohe Gesamtrendite kam zusammen mit Rückgängen, die bei breiten Aktien- oder Anleihefonds in dieser Tabelle nicht vorkommen.`,
        ],
        table: { cap: `Bitcoin unter ${f.n} Anlageklassen, Gesamtrendite je Kalenderjahr in US-Dollar`, cols: ['Jahr', 'Rendite von Bitcoin', 'Platz'], rows: f.rank.slice().reverse().map(r => [r.y, sg(r.btc), r.first === 'BTC' ? '1.' : r.last === 'BTC' ? `${r.n}. (letzter)` : '']) },
      }, {
        id: 'tabelle-lesen', h: 'So lesen Sie <span>die Tabelle</span>', p: [
          `Gesamtrendite heißt, dass Dividenden und Ausschüttungen eingerechnet und wieder angelegt sind. Die Spalte „gesamt“ verkettet alle Jahre zu einer Zahl, „annualisiert“ rechnet sie auf einen gleichmäßigen Jahreswert um. Steuern, Handelskosten und Inflation sind nicht abgezogen.`,
          `Für Anleger im Euroraum ist die EUR-Ansicht wichtig, denn die meisten Fonds in der Tabelle rechnen in US-Dollar ab. Der Wechselkurs kann das Ergebnis eines Jahres deutlich verändern. Einen genaueren Vergleich mit Edelmetallen und Öl gibt es unter <a href="/de/bitcoin-vs-gold.html">Bitcoin vs. Gold</a>.`,
        ] }],
    };
  },

  'trading-volume'() {
    return {
      sections: [{
        id: 'was-ist-das-volumen', h: 'Was das Handelsvolumen <span>aussagt</span>', p: [
          `Das 24-Stunden-Volumen ist der Wert aller Bitcoin-Geschäfte, die Börsen in den letzten 24 Stunden gemeldet haben. Jeder Handel hat einen Käufer und einen Verkäufer. Ein hohes Volumen bedeutet deshalb nicht, dass mehr gekauft als verkauft wurde, sondern dass viel Kapital den Besitzer gewechselt hat.`,
          `Weil das Volumen in US-Dollar angegeben wird, steigt es auch dann, wenn dieselbe Menge Bitcoin zu einem höheren Preis gehandelt wird. Beim Vergleich zweier Zeiträume lohnt sich daher der Blick auf den Kurs. An Wochenenden ist das Volumen oft niedriger, einzelne Tage sind also schlecht vergleichbar.`,
        ] }, {
        id: 'was-fehlt', h: 'Was in der Zahl <span>nicht enthalten ist</span>', p: [
          `CoinGecko zählt den Handel an den erfassten Kryptobörsen. Nicht enthalten sind Umsätze von Bitcoin-ETFs an Aktienbörsen und Überweisungen auf der Bitcoin-Blockchain, denn eine Überweisung zwischen zwei eigenen Wallets ist kein Verkauf.`,
          `Die Angaben stammen von den Börsen selbst. Manche Handelsplätze weisen durch Scheingeschäfte (Wash-Trading) zu hohe Umsätze aus. Der Verlauf über Wochen sagt deshalb mehr als der absolute Wert eines Tages. Die Stimmung am Markt zeigt der <a href="/de/fear-greed.html">Angst-und-Gier-Index</a>, in den auch das Volumen einfließt.`,
        ] }],
    };
  },

  'root-cycles'() {
    return {
      sections: [{
        id: 'halvings', h: 'Die Halvings <span>auf der x-Achse</span>', p: [
          `Alle 210.000 Blöcke halbiert sich die Menge neuer Bitcoins, die Miner je Block erhalten. Das dauert ungefähr vier Jahre. Der Chart zählt in diesen Abschnitten statt in Kalenderjahren, damit die Zyklen direkt vergleichbar sind.`,
        ],
        table: { cap: 'Bisherige Halvings', cols: ['Halving', 'Block', 'Datum (UTC)', 'Neue Bitcoins je Block'], rows: [
          ['H1', '210.000', '28. November 2012', '25'], ['H2', '420.000', '9. Juli 2016', '12,5'], ['H3', '630.000', '11. Mai 2020', '6,25'], ['H4', '840.000', '20. April 2024', '3,125']] },
      }, {
        id: 'grenzen', h: 'Was ein Potenzgesetz-Modell <span>nicht leisten kann</span>', p: [
          `Ein Potenzgesetz beschreibt, dass der Preis in einem festen Verhältnis zum Alter des Netzwerks wächst. Es passt gut auf die bisherigen Kurse, weil es an ihnen ausgerichtet wurde. Vier abgeschlossene Halving-Abschnitte sind aber eine sehr kleine Zahl von Beobachtungen, und das Modell nennt keinen Grund, warum sich der Verlauf fortsetzen muss.`,
          `Der <a href="/de/rainbow-chart.html">Regenbogen-Chart</a> beruht auf einer ähnlichen Idee mit einer anderen Kurve. Ohne Modell kommt der <a href="/de/ma-200w.html">200-Wochen-Durchschnitt</a> aus, der nur vergangene Schlusskurse mittelt.`,
        ] }],
    };
  },
};
